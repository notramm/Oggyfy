const express              = require("express");
const router               = express.Router();
const usersellController = require("../controllers/usersell.controller");
const {
  authMiddleware,
  authorize,
} = require("../middlewares/auth.middleware");

// PUBLIC — CATALOG BROWSING
// GET /api/device-sell/brands?category=mobile
router.get("/brands",                        usersellController.getBrands);

// GET /api/device-sell/brands/:brand/models?category=mobile
router.get("/brands/:brand/models",          usersellController.getModelsByBrand);

// GET /api/device-sell/models/:modelId/variants
router.get("/models/:modelId/variants",      usersellController.getVariantsByModel);

// GET /api/device-sell/evaluation-config
router.get("/evaluation-config",             usersellController.getEvaluationConfig);

// USER — SELL FLOW
// POST /api/device-sell/calculate — preview price before submitting
router.post(
  "/calculate",
  authMiddleware,
  authorize("user"),
  usersellController.calculatePrice
);

// POST /api/device-sell/submit — submit final listing
router.post(
  "/submit",
  authMiddleware,
  authorize("user"),
  usersellController.submitListing
);

// GET /api/device-sell/my-listings — user sees own listings
router.get(
  "/my-listings",
  authMiddleware,
  authorize("user"),
  usersellController.getMyListings
);


// DELETE /api/device-sell/listings/:listingId — user cancels listing
router.delete(
  "/listings/:listingId",
  authMiddleware,
  authorize("user"),
  usersellController.cancelListing
);

module.exports = router;