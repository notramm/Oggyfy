const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema({
  ram:       { type: String, default: null },   
  storage:   { type: String, required: true }, 
  basePrice: { type: Number, required: true }, 
}, { _id: true });

const deviceModelSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true }, 
  image:    { type: String, default: null },             
  variants: [variantSchema],
  soldCount: { type: Number, default: 0 },               
}, { _id: true });

const deviceCatalogSchema = new mongoose.Schema(
  {
    brand:    { type: String, required: true, trim: true }, 
    category: {
      type: String,
      enum: ["mobile", "laptop", "tablet", "smartwatch", "camera"],
      default: "mobile",
    },
    models: [deviceModelSchema],
  },
  { timestamps: true }
);

deviceCatalogSchema.index({ brand: 1, category: 1 });

module.exports = mongoose.model("DeviceCatalog", deviceCatalogSchema);