import express from "express";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();

app.use(express.json());

app.post("/identify", async (req, res) => {
  const { email, phoneNumber } = req.body;

  if (!email && !phoneNumber) {
    return res.status(400).json({
      message: "email or phoneNumber required"
    });
  }

  // find existing contacts
  const existingContacts = await prisma.contact.findMany({
    where: {
      OR: [
        { email: email || undefined },
        { phoneNumber: phoneNumber || undefined }
      ]
    },
    orderBy: { createdAt: "asc" }
  });

  // CASE 1 — No existing contact
  if (existingContacts.length === 0) {
    const newContact = await prisma.contact.create({
      data: {
        email,
        phoneNumber,
        linkPrecedence: "primary"
      }
    });

    return res.json({
      contact: {
        primaryContactId: newContact.id,
        emails: [newContact.email],
        phoneNumbers: [newContact.phoneNumber],
        secondaryContactIds: []
      }
    });
  }

  // CASE 2 — Existing contact found
  const primaryContact =
    existingContacts.find(c => c.linkPrecedence === "primary") ||
    existingContacts[0];

  return res.json({
    contact: {
      primaryContactId: primaryContact.id,
      emails: [...new Set(existingContacts.map(c => c.email).filter(Boolean))],
      phoneNumbers: [...new Set(existingContacts.map(c => c.phoneNumber).filter(Boolean))],
      secondaryContactIds: existingContacts
        .filter(c => c.linkPrecedence === "secondary")
        .map(c => c.id)
    }
  });
});

app.listen(3000, () => {
  console.log("Server running on port 3000");
});

app.get("/", (req, res) => {
    res.send("Bitespeed Identity Service Running 🚀");
  });