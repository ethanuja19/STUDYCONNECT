const fs = require("fs");
const path = require("path");

const apiUrl = process.env.https://studyconnect-backend-wyh2.onrender.com;

if (!apiUrl) {
    throw new Error("API_BASE_URL is not configured");
}

const config = `
window.API_BASE_URL = "${https://studyconnect-backend-wyh2.onrender.com}";
`;

fs.writeFileSync(
    path.join(__dirname, "js", "config.js"),
    config
);

console.log("Frontend API configuration generated!");
