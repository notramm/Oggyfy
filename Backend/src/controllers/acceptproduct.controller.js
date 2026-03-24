const mongoose          = require("mongoose");
const DeviceCatalog     = require("../models/deviceCatalog.model");
const DeviceListing     = require("../models/deviceListing.model");
const EvaluationConfig  = require("../models/evaluationConfig.model");


// SELLER Accept — Incoming sell Request From User
exports.acceptListing = async (req, res) => {
  try {
    const { listingId } = req.params;
    const sellerId      = req.user._id;

    if (!isValidObjectId(listingId)) {
      return res.status(400).json({ message: "Invalid listing ID" });
    }

    const listing = await DeviceListing.findOne({
      _id:    listingId,
      status: "available",
    }).populate("listedBy", "firstname lastname mobile");

    if (!listing) {
      return res.status(404).json({
        message: "Listing not found or already accepted by another seller",
      });
    }

    // Seller cannot accept their own listing (edge case)
    if (listing.listedBy._id.toString() === sellerId.toString()) {
      return res.status(400).json({ message: "You cannot accept your own listing" });
    }

    listing.status     = "accepted";
    listing.acceptedAt = new Date();
    await listing.save();

    res.status(200).json({
      success: true,
      message: "Listing accepted. Contact the user to arrange pickup.",
      data: {
        listingId:  listing._id,
        device:     `${listing.model}`,
        finalPrice: listing.finalPrice,
        user: {
          name:   `${listing.listedBy.firstname} ${listing.listedBy.lastname}`,
          mobile: listing.listedBy.mobile,
        },
      },
    });
  } catch (error) {
    console.error("acceptListing error:", error);
    res.status(500).json({ message: "Failed to accept listing" });
  }
};


// SELLER COMPLETES — after face-to-face inspection
exports.completeListing = async (req, res) => {
  try {
    const { listingId } = req.params;

    if (!isValidObjectId(listingId)) {
      return res.status(400).json({ message: "Invalid listing ID" });
    }

    const listing = await DeviceListing.findOne({
      _id:        listingId,
      status:     "accepted",
    });

    if (!listing) {
      return res.status(404).json({
        message: "Listing not found or you are not the accepting seller",
      });
    }

    listing.status      = "completed";
    listing.completedAt = new Date();
    await listing.save();

    res.status(200).json({
      success: true,
      message: "Transaction completed successfully",
      data: {
        listingId:   listing._id,
        finalPrice:  listing.finalPrice,
        completedAt: listing.completedAt,
      },
    });
  } catch (error) {
    console.error("completeListing error:", error);
    res.status(500).json({ message: "Failed to complete listing" });
  }
};


// SELLER REJECTS — after face-to-face inspection
exports.rejectListing = async (req, res) => {
  try {
    const { listingId } = req.params;
    const { reason }    = req.body;

    if (!isValidObjectId(listingId)) {
      return res.status(400).json({ message: "Invalid listing ID" });
    }

    const listing = await DeviceListing.findOne({
      _id:        listingId,
      status:     "accepted",
    });

    if (!listing) {
      return res.status(404).json({
        message: "Listing not found or you are not the accepting seller",
      });
    }

    // Put back to available so other sellers can accept
    listing.status          = "available";
    listing.acceptedAt      = null;
    listing.rejectedAt      = new Date();
    listing.rejectionReason = reason?.trim() || null;
    await listing.save();

    res.status(200).json({
      success: true,
      message: "Listing rejected. It is now available for other sellers.",
      data: {
        listingId: listing._id,
        status:    "available",
        reason:    reason?.trim() || null,
      },
    });
  } catch (error) {
    console.error("rejectListing error:", error);
    res.status(500).json({ message: "Failed to reject listing" });
  }
};


// SELLER — GET THEIR OWN ACCEPTED/COMPLETED LISTINGS 
exports.getMyAcceptedListings = async (req, res) => {
  try {
    const listings = await DeviceListing.find({
      status:     { $in: ["accepted", "completed"] },
    })
      .sort({ acceptedAt: -1 })
      .populate("listedBy", "firstname lastname mobile defaultAddress")
      .lean();
 
    res.status(200).json({
      success: true,
      count:   listings.length,
      data:    listings,
    });
  } catch (error) {
    console.error("getMyAcceptedListings error:", error);
    res.status(500).json({ message: "Failed to fetch your accepted listings" });
  }
};


// GET ALL AVAILABLE DEVICE LISTINGS — for sellers to browse
exports.getListings = async (req, res) => {
  try {
    const { brand, model, category, page = 1, limit = 20 } = req.query;

    const filter = { status: "available" };
    if (brand)    filter.brand    = new RegExp(brand, "i");
    if (model)    filter.model    = new RegExp(model, "i");
    if (category) filter.category = category;    // ✅ filter by category

    const pageNum  = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
    const skip     = (pageNum - 1) * limitNum;

    const [listings, total] = await Promise.all([
      DeviceListing.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate("listedBy", "firstname lastname mobile defaultAddress")
        .lean(),
      DeviceListing.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      pagination: {
        total,
        page:       pageNum,
        limit:      limitNum,
        totalPages: Math.ceil(total / limitNum),
        hasNext:    pageNum < Math.ceil(total / limitNum),
        hasPrev:    pageNum > 1,
      },
      data: listings,
    });
  } catch (error) {
    console.error("getListings error:", error);
    res.status(500).json({ message: "Failed to fetch listings" });
  }
};


// Add brand with models
exports.addBrandCatalog = async (req, res) => {
  try {
    const { brand, category, models } = req.body;

    if (!brand || !models?.length) {
      return res.status(400).json({ message: "brand and models are required" });
    }

    const existing = await DeviceCatalog.findOne({ brand, category });
    if (existing) {
      return res.status(409).json({ message: "Brand already exists in catalog" });
    }

    const catalog = await DeviceCatalog.create({ brand, category, models });

    res.status(201).json({
      success: true,
      message: "Brand catalog created",
      data:    catalog,
    });
  } catch (error) {
    console.error("addBrandCatalog error:", error);
    res.status(500).json({ message: "Failed to add brand catalog" });
  }
};


// Update evaluation config
exports.updateEvaluationConfig = async (req, res) => {
  try {
    const { category, questions, defects, accessories, processingFee } = req.body;

    if (!category) {
      return res.status(400).json({
        message: "category is required",
        allowed: ["mobile", "laptop", "tablet", "smartwatch", "camera"],
      });
    }

    const config = await EvaluationConfig.findOneAndUpdate(
      { category },                                        
      { $set: { category, questions, defects, accessories, processingFee } },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: `Evaluation config updated for category: ${category}`,
      data:    config,
    });
  } catch (error) {
    console.error("updateEvaluationConfig error:", error);
    res.status(500).json({ message: "Failed to update config" });
  }
};