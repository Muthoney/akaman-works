
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs/promises");

const app = express();
const PORT = process.env.PORT || 3000;

// Path to your main website folder
const websiteFolder = path.join(__dirname, "..");

// File where project inquiries will be stored
const inquiriesFile = path.join(__dirname, "inquiries.json");

// Service that emails each inquiry to Akaman Works
const emailServiceUrl =
  process.env.INQUIRY_EMAIL_URL ||
  "https://formsubmit.co/ajax/7a21a070730a5b087ae12b55bb985eeb";

// File changes run one at a time so simultaneous inquiries are all kept
let pendingWrite = Promise.resolve();

function updateInquiries(change) {
  const write = pendingWrite.then(async () => {
    let inquiries = [];

    try {
      inquiries = JSON.parse(await fs.readFile(inquiriesFile, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    change(inquiries);
    await fs.writeFile(inquiriesFile, JSON.stringify(inquiries, null, 2), "utf8");
  });

  pendingWrite = write.catch(() => {});
  return write;
}

// Emails a saved inquiry and records whether it worked
async function emailInquiry(inquiry) {
  let emailStatus = "sent";

  try {
    const response = await fetch(emailServiceUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // FormSubmit only accepts requests that name the website they come from
        Origin: process.env.SITE_URL || `http://localhost:${PORT}`,
        Referer: `${process.env.SITE_URL || `http://localhost:${PORT}`}/contact.html`
      },
      body: JSON.stringify({
        _subject: `New project inquiry from ${inquiry.name} - Akaman Works`,
        _template: "table",
        name: inquiry.name,
        email: inquiry.email,
        phone: inquiry.phone || "Not given",
        "Service requested": inquiry.projectType,
        "Site location or plot size": inquiry.site || "Not given",
        "Project details": inquiry.message || "Not given"
      }),
      signal: AbortSignal.timeout(60000)
    });
    const result = await response.json();

    if (!response.ok || String(result.success) === "false") {
      throw new Error(result.message || `Email service returned ${response.status}`);
    }
  } catch (error) {
    emailStatus = `failed: ${error.message}`;
    console.error(`Inquiry ${inquiry.id} is saved but was not emailed:`, error.message);
  }

  try {
    await updateInquiries((inquiries) => {
      const saved = inquiries.find((item) => item.id === inquiry.id);
      if (saved) saved.emailStatus = emailStatus;
    });
  } catch (error) {
    console.error("Could not record the email status:", error.message);
  }
}

// Middleware
app.use(express.json({ limit: "20kb" }));

// Allow local development requests.
// Your website is served from this same server, so CORS
// is not normally needed for the contact form.
if (process.env.ALLOW_CORS === "true") {
  app.use(cors());
}

// Serve only the public website: the pages and their css, js, and images.
// Everything else, including this backend folder, stays private.
for (const folder of ["css", "js", "images"]) {
  app.use(`/${folder}`, express.static(path.join(websiteFolder, folder)));
}

app.get(["/", "/:page.html"], (req, res) => {
  const page = req.params.page || "index";

  if (!/^[a-z0-9_-]+$/i.test(page)) return res.sendStatus(404);

  res.sendFile(`${page}.html`, { root: websiteFolder }, (error) => {
    if (error && !res.headersSent) res.sendStatus(404);
  });
});

// Backend health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Akaman Works backend is running!"
  });
});

// Receive a project inquiry
app.post("/api/contact", async (req, res) => {
  try {
    const { name, email, projectType, message = "", phone = "", site = "" } = req.body || {};

    // Check that every field is a string
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof projectType !== "string" ||
      typeof message !== "string" ||
      typeof phone !== "string" ||
      typeof site !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete the required fields."
      });
    }

    // Clean the submitted values
    const inquiry = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      projectType: projectType.trim(),
      site: site.trim(),
      message: message.trim(),
      receivedAt: new Date().toISOString()
    };

    // Validate required fields and email
    if (
      !inquiry.name ||
      !inquiry.projectType ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid details and an email address."
      });
    }

    // Limit field lengths
    if (
      inquiry.name.length > 100 ||
      inquiry.email.length > 254 ||
      inquiry.phone.length > 25 ||
      inquiry.projectType.length > 100 ||
      inquiry.site.length > 200 ||
      inquiry.message.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more fields exceed the allowed length."
      });
    }

    // Save first so nothing is lost, then email without making the visitor wait
    await updateInquiries((inquiries) => inquiries.push(inquiry));
    emailInquiry(inquiry);

    return res.status(201).json({
      success: true,
      message: "Thank you! Your project inquiry has been received."
    });
  } catch (error) {
    console.error("Contact form error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to save your inquiry. Please try again later."
    });
  }
});

// Handle invalid API endpoints
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found."
  });
});

// Start the server
app.listen(PORT, () => {
  console.log("----------------------------------------");
  console.log("       AKAMAN WORKS BACKEND");
  console.log("----------------------------------------");
  console.log(`Website: http://localhost:${PORT}`);
  console.log(`API test: http://localhost:${PORT}/api/health`);
  console.log("Server is ready.");
  console.log("----------------------------------------");
});
