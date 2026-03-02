import { Router } from "express";
import { PrismaClient } from "@prisma/client";

const router = Router();
const prisma = new PrismaClient();

router.post("/", async (req, res) => {
    const { email, phoneNumber } = req.body;
  
    if (!email && !phoneNumber) {
      return res.status(400).json({
        message: "email or phoneNumber required"
      });
    }
  
    const orConditions: any[] = [];
    if (email) orConditions.push({ email });
    if (phoneNumber) orConditions.push({ phoneNumber });
  
    // 1️⃣ Find direct matches
    const directMatches = await prisma.contact.findMany({
      where: { OR: orConditions },
      orderBy: { createdAt: "asc" }
    });
  
    // 2️⃣ If none exist → create primary
    if (directMatches.length === 0) {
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
          emails: [email],
          phoneNumbers: [phoneNumber],
          secondaryContactIds: []
        }
      });
    }
  
    // 3️⃣ Collect ALL related contacts (expand graph)
    const relatedIds = new Set<number>();
  
    for (const contact of directMatches) {
      if (contact.linkPrecedence === "primary") {
        relatedIds.add(contact.id);
      } else if (contact.linkedId) {
        relatedIds.add(contact.linkedId);
      }
    }
  
    const relatedContacts = await prisma.contact.findMany({
      where: {
        OR: [
          { id: { in: Array.from(relatedIds) } },
          { linkedId: { in: Array.from(relatedIds) } }
        ]
      },
      orderBy: { createdAt: "asc" }
    });
  
    // 4️⃣ Find ALL primaries in this group
    const primaries = relatedContacts.filter(
      c => c.linkPrecedence === "primary"
    );
  
    // 5️⃣ Oldest primary survives
    const oldestPrimary = primaries.sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    )[0];
  
    // 6️⃣ Convert other primaries to secondary
    for (const p of primaries) {
      if (p.id !== oldestPrimary.id) {
        await prisma.contact.update({
          where: { id: p.id },
          data: {
            linkPrecedence: "secondary",
            linkedId: oldestPrimary.id
          }
        });
      }
    }
  
    // 7️⃣ Refresh group after merge
    const fullGroup = await prisma.contact.findMany({
      where: {
        OR: [
          { id: oldestPrimary.id },
          { linkedId: oldestPrimary.id }
        ]
      },
      orderBy: { createdAt: "asc" }
    });
  
    const emailExists = fullGroup.some(c => c.email === email);
    const phoneExists = fullGroup.some(c => c.phoneNumber === phoneNumber);
  
    // 8️⃣ If new info → create secondary
    if (!emailExists || !phoneExists) {
      await prisma.contact.create({
        data: {
          email,
          phoneNumber,
          linkPrecedence: "secondary",
          linkedId: oldestPrimary.id
        }
      });
    }
  
    const finalContacts = await prisma.contact.findMany({
      where: {
        OR: [
          { id: oldestPrimary.id },
          { linkedId: oldestPrimary.id }
        ]
      },
      orderBy: { createdAt: "asc" }
    });
  
    return res.json({
      contact: {
        primaryContactId: oldestPrimary.id,
        emails: [
          ...new Set(finalContacts.map(c => c.email).filter(Boolean))
        ],
        phoneNumbers: [
          ...new Set(finalContacts.map(c => c.phoneNumber).filter(Boolean))
        ],
        secondaryContactIds: finalContacts
          .filter(c => c.linkPrecedence === "secondary")
          .map(c => c.id)
      }
    });
  });
export default router;