const express              = require("express");
const router               = express.Router();
const acceptproductController = require("../controllers/acceptproduct.controller");
const {
  authMiddleware,
  authorize,
} = require("../middlewares/auth.middleware");


// SELLER — BROWSE AND ACCEPT LISTINGS
router.get(
  "/my-accepted-listings",
  authMiddleware,
  authorize("seller"),
  acceptproductController.getMyAcceptedListings
);

// GET /api/device-sell/listings — sellers browse available listings
router.get(
  "/listings",
  authMiddleware,
  authorize("seller"),
  acceptproductController.getListings
);

// POST /api/device-sell/listings/:listingId/accept
router.post(
  "/listings/:listingId/accept",
  authMiddleware,
  authorize("seller"),
  acceptproductController.acceptListing
);

// POST /api/device-sell/listings/:listingId/complete — after inspection
router.post(
  "/listings/:listingId/complete",
  authMiddleware,
  authorize("seller"),
  acceptproductController.completeListing
);

// POST /api/device-sell/listings/:listingId/reject — after inspection
router.post(
  "/listings/:listingId/reject",
  authMiddleware,
  authorize("seller"),
  acceptproductController.rejectListing
);

// SELLER — MANAGE CATALOG + CONFIG
router.post(
  "/brand-catalog",
  authMiddleware,
  authorize("seller"),
  acceptproductController.addBrandCatalog
);

router.put(
  "/evaluation-config",
  authMiddleware,
  authorize("seller"),
  acceptproductController.updateEvaluationConfig
);

module.exports = router;