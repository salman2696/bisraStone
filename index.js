const express = require("express");
const { mainOspcbDataSendHandler } = require("./ospcb");

const app = express();
const PORT = 3004;

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  // run immediately when server starts
  mainOspcbDataSendHandler();

  // run every 5 minutes
  setInterval(
    () => {
      console.log("Running OSPCB handler...");
      mainOspcbDataSendHandler();
    },
    5 * 60 * 1000,
  );
});

// Optional test route
app.get("/", (req, res) => {
  res.send("Server is running");
});
