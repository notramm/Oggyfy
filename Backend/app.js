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

// API routes
app.use("/api/auth",          authRouter);


module.exports = app;