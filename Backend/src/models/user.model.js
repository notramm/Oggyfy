const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // ─── BASIC INFO ────────────────────────────────────────────────────────────

    firstname: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
    },

    lastname: {
      type: String,
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    mobile: {
      type: String,
      required: [true, "Mobile is required"],
      unique: true,
      trim: true,
    },

    role: {
      type: String,
      enum: ["seller", "user"],
      default: "user",
    },

    // ─── LOCATION — GeoJSON Point for proximity search ─────────────────────────
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0],
      },
    },

    // ─── DEFAULT ADDRESS SNAPSHOT ──────────────────────────────────────────────
    defaultAddress: {
      street: { type: String, default: null },
      city: { type: String, default: null },
      state: { type: String, default: null },
      pincode: { type: String, default: null },
      full: { type: String, default: null },
    },
  
    // ─── AUTH ──────────────────────────────────────────────────────────────────

    refreshToken: {
      type: String,
      default: null,
    },

    wishlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        default: [],
      },
    ],
    cart: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        addedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  },
);

// ─── INDEXES ───────────────────────────────────────────────────────────────────

userSchema.index({ location: "2dsphere" }); // geospatial queries
userSchema.index({ role: 1 });
userSchema.index({ email: 1 });
userSchema.index({ mobile: 1 });

module.exports = mongoose.model("User", userSchema);
