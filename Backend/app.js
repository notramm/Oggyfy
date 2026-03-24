const express      = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const app          = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));

// Import route handlers
const authRouter         = require("./src/routes/auth.routes");
const usersellRouter         = require("./src/routes/usersell.routes");
const acceptproductRouter         = require("./src/routes/acceptproduct.routes");


// API routes
app.use("/api/auth",          authRouter);
app.use("/api/product-sell",          usersellRouter);
app.use("/api/accept-product",          acceptproductRouter);


module.exports = app;