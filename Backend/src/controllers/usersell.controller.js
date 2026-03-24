const mongoose          = require("mongoose");
const DeviceCatalog     = require("../models/deviceCatalog.model");
const DeviceListing     = require("../models/deviceListing.model");
const EvaluationConfig  = require("../models/evaluationConfig.model");

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// STEP 1 — GET BRANDS
exports.getBrands = async (req, res) => {
  try {
    const { category } = req.query;

    // ✅ category is required
    if (!category) {
      return res.status(400).json({
        message: "category is required",
        allowed: ["mobile", "laptop", "tablet", "smartwatch", "camera"],
      });
    }

    const brands = await DeviceCatalog
      .find({ category })
      .select("brand")
      .lean();

    if (brands.length === 0) {
      return res.status(404).json({ message: `No brands found for category: ${category}` });
    }

    res.status(200).json({
      success:  true,
      category,
      data:     brands.map((b) => b.brand),
    });
  } catch (error) {
    console.error("getBrands error:", error);
    res.status(500).json({ message: "Failed to fetch brands" });
  }
};

// STEP 2 — GET MODELS BY BRAND
exports.getModelsByBrand = async (req, res) => {
  try {
    const { brand }    = req.params;
    const { category } = req.query;

    if (!category) {
      return res.status(400).json({
        message: "category is required",
        allowed: ["mobile", "laptop", "tablet", "smartwatch", "camera"],
      });
    }

    const catalog = await DeviceCatalog
      .findOne({ brand, category })
      .select("brand models.name models.image models.soldCount models._id")
      .lean();

    if (!catalog) {
      return res.status(404).json({ message: `Brand "${brand}" not found in category "${category}"` });
    }

    res.status(200).json({
      success:  true,
      brand:    catalog.brand,
      category,
      data:     catalog.models.map((m) => ({
        id:        m._id,
        name:      m.name,
        image:     m.image,
        soldCount: m.soldCount,
      })),
    });
  } catch (error) {
    console.error("getModelsByBrand error:", error);
    res.status(500).json({ message: "Failed to fetch models" });
  }
};

// STEP 3 — GET VARIANTS BY MODEL
exports.getVariantsByModel = async (req, res) => {
  try {
    const { modelId } = req.params;

    const catalog = await DeviceCatalog
      .findOne({ "models._id": modelId })
      .lean();

    if (!catalog) {
      return res.status(404).json({ message: "Model not found" });
    }

    const model = catalog.models.find(
      (m) => m._id.toString() === modelId
    );

    res.status(200).json({
      success: true,
      model:   model.name,
      image:   model.image,
      data:    model.variants.map((v) => ({
        id:        v._id,
        ram:       v.ram,
        storage:   v.storage,
        label:     v.ram ? `${v.ram}/${v.storage}` : v.storage,
        basePrice: v.basePrice,
      })),
    });
  } catch (error) {
    console.error("getVariantsByModel error:", error);
    res.status(500).json({ message: "Failed to fetch variants" });
  }
};


// STEP 4 — GET EVALUATION CONFIG - Returns questions, defects, accessories with deduction %
exports.getEvaluationConfig = async (req, res) => {
  try {
    const { category } = req.query;

    if (!category) {
      return res.status(400).json({
        message: "category is required",
        allowed: ["mobile", "laptop", "tablet", "smartwatch", "camera"],
      });
    }

    const config = await EvaluationConfig.findOne({ category }).lean();

    if (!config) {
      return res.status(404).json({
        message: `Evaluation config not found for category: ${category}`,
      });
    }

    res.status(200).json({
      success:  true,
      category,
      data: {
        questions:     config.questions.sort((a, b) => a.order - b.order),
        defects:       config.defects.sort((a, b) => a.order - b.order),
        accessories:   config.accessories.sort((a, b) => a.order - b.order),
        processingFee: config.processingFee,
      },
    });
  } catch (error) {
    console.error("getEvaluationConfig error:", error);
    res.status(500).json({ message: "Failed to fetch evaluation config" });
  }
};


// STEP 5 — CALCULATE PRICE (preview before submit)
exports.calculatePrice = async (req, res) => {
  try {
    const {
      variantId,
      modelId,
      category,
      answers,
      defectKeys,
      accessoryKeys,
    } = req.body;

    if (!category) {
      return res.status(400).json({ message: "category is required" });
    }

    const catalog = await DeviceCatalog
      .findOne({ "models._id": modelId })
      .lean();

    if (!catalog) {
      return res.status(404).json({ message: "Model not found" });
    }

    const model = catalog.models.find(
      (m) => m._id.toString() === modelId
    );
    const variant = model?.variants.find(
      (v) => v._id.toString() === variantId
    );

    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    // ✅ Fetch config by category
    const config = await EvaluationConfig.findOne({ category }).lean();
    if (!config) {
      return res.status(500).json({
        message: `Evaluation config not found for category: ${category}`,
      });
    }

    let totalDeductionPercent = 0;
    const deductionBreakdown  = [];

    if (answers) {
      for (const q of config.questions) {
        const answer = answers[q.key];
        if (answer === false && q.deductionOnNo > 0) {
          totalDeductionPercent += q.deductionOnNo;
          deductionBreakdown.push({
            reason:    q.label,
            deduction: q.deductionOnNo,
          });
        }
      }
    }

    if (defectKeys?.length > 0) {
      for (const key of defectKeys) {
        const defect = config.defects.find((d) => d.key === key);
        if (defect) {
          totalDeductionPercent += defect.deduction;
          deductionBreakdown.push({
            reason:    defect.label,
            deduction: defect.deduction,
          });
        }
      }
    }

    let totalAdditionPercent = 0;
    const additionBreakdown  = [];

    if (accessoryKeys?.length > 0) {
      for (const key of accessoryKeys) {
        const accessory = config.accessories.find((a) => a.key === key);
        if (accessory && accessory.addition > 0) {
          totalAdditionPercent += accessory.addition;
          additionBreakdown.push({
            reason:   accessory.label,
            addition: accessory.addition,
          });
        }
      }
    }

    const basePrice       = variant.basePrice;
    const deductionAmount = parseFloat(((basePrice * totalDeductionPercent) / 100).toFixed(2));
    const additionAmount  = parseFloat(((basePrice * totalAdditionPercent) / 100).toFixed(2));
    const afterDeductions = basePrice - deductionAmount + additionAmount;
    const processingFee   = config.processingFee;
    const finalPrice      = Math.max(0, Math.round(afterDeductions - processingFee));

    res.status(200).json({
      success: true,
      data: {
        device: {
          model:    model.name,
          variant:  variant.ram ? `${variant.ram}/${variant.storage}` : variant.storage,
          image:    model.image,
          category,
        },
        pricing: {
          basePrice,
          deductionPercent: totalDeductionPercent,
          deductionAmount,
          additionAmount,
          processingFee,
          finalPrice,
        },
        breakdown: {
          deductions: deductionBreakdown,
          additions:  additionBreakdown,
        },
      },
    });
  } catch (error) {
    console.error("calculatePrice error:", error);
    res.status(500).json({ message: "Failed to calculate price" });
  }
};


// STEP 6 — SUBMIT LISTING - Creates the device listing after user confirms price
exports.submitListing = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      variantId,
      modelId,
      category,       
      answers,
      defectKeys,
      accessoryKeys,
    } = req.body;

    if (!category) {
      return res.status(400).json({ message: "category is required" });
    }

    const catalog = await DeviceCatalog
      .findOne({ "models._id": modelId })
      .lean();

    if (!catalog) {
      return res.status(404).json({ message: "Model not found" });
    }

    const model = catalog.models.find(
      (m) => m._id.toString() === modelId
    );
    const variant = model?.variants.find(
      (v) => v._id.toString() === variantId
    );

    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    // ✅ Fetch config by category
    const config = await EvaluationConfig.findOne({ category }).lean();
    if (!config) {
      return res.status(500).json({
        message: `Evaluation config not found for category: ${category}`,
      });
    }

    let totalDeductionPercent = 0;
    const defectsData         = [];

    if (answers) {
      for (const q of config.questions) {
        if (answers[q.key] === false && q.deductionOnNo > 0) {
          totalDeductionPercent += q.deductionOnNo;
        }
      }
    }

    if (defectKeys?.length > 0) {
      for (const key of defectKeys) {
        const defect = config.defects.find((d) => d.key === key);
        if (defect) {
          totalDeductionPercent += defect.deduction;
          defectsData.push({
            key:       defect.key,
            label:     defect.label,
            deduction: defect.deduction,
          });
        }
      }
    }

    let totalAdditionPercent = 0;
    const hasOriginalCharger = accessoryKeys?.includes("original_charger") || false;
    const hasOriginalBox     = accessoryKeys?.includes("original_box")     || false;

    if (accessoryKeys?.length > 0) {
      for (const key of accessoryKeys) {
        const accessory = config.accessories.find((a) => a.key === key);
        if (accessory) totalAdditionPercent += accessory.addition;
      }
    }

    const basePrice       = variant.basePrice;
    const deductionAmount = parseFloat(((basePrice * totalDeductionPercent) / 100).toFixed(2));
    const additionAmount  = parseFloat(((basePrice * totalAdditionPercent) / 100).toFixed(2));
    const processingFee   = config.processingFee;
    const finalPrice      = Math.max(0, Math.round(basePrice - deductionAmount + additionAmount - processingFee));

    const listing = await DeviceListing.create({
      listedBy:  userId,
      brand:     catalog.brand,
      category,                    // ✅ saved on listing
      model:     model.name,
      ram:       variant.ram,
      storage:   variant.storage,
      image:     model.image,

      evaluation: {
        canMakeCalls:        answers?.can_make_calls   ?? true,
        touchWorking:        answers?.touch_working    ?? true,
        originalScreen:      answers?.original_screen  ?? true,
        defects:             defectsData,
        hasOriginalCharger,
        hasOriginalBox,
      },

      basePrice,
      totalDeduction:  totalDeductionPercent,
      deductionAmount,
      processingFee,
      finalPrice,
      status:          "available",
    });

    await DeviceCatalog.updateOne(
      { "models._id": modelId },
      { $inc: { "models.$.soldCount": 1 } }
    );

    res.status(201).json({
      success: true,
      message: "Your device has been listed. Sellers will contact you soon.",
      data: {
        listingId:  listing._id,
        device:     `${model.name} (${variant.ram ? `${variant.ram}/` : ""}${variant.storage})`,
        category,
        finalPrice,
        status:     "available",
      },
    });
  } catch (error) {
    console.error("submitListing error:", error);
    res.status(500).json({ message: "Failed to submit listing" });
  }
};


// USER CANCELS THEIR OWN LISTING
exports.cancelListing = async (req, res) => {
  try {
    const { listingId } = req.params;
    const userId        = req.user._id;

    if (!isValidObjectId(listingId)) {
      return res.status(400).json({ message: "Invalid listing ID" });
    }

    const listing = await DeviceListing.findOne({
      _id:      listingId,
      listedBy: userId,
      status:   { $in: ["available"] }, // can only cancel if not yet accepted
    });

    if (!listing) {
      return res.status(404).json({
        message: "Listing not found or cannot be cancelled (already accepted)",
      });
    }

    listing.status = "cancelled";
    await listing.save();

    res.status(200).json({
      success: true,
      message: "Listing cancelled successfully",
    });
  } catch (error) {
    console.error("cancelListing error:", error);
    res.status(500).json({ message: "Failed to cancel listing" });
  }
};


// GET MY LISTINGS — user sees their own listings
exports.getMyListings = async (req, res) => {
  try {
    const listings = await DeviceListing.find({ listedBy: req.user._id })
      .sort({ createdAt: -1 })
      .populate("acceptedBy", "firstname lastname mobile")
      .lean();

    res.status(200).json({
      success: true,
      count:   listings.length,
      data:    listings,
    });
  } catch (error) {
    console.error("getMyListings error:", error);
    res.status(500).json({ message: "Failed to fetch your listings" });
  }
};



