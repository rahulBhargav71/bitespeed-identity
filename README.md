Bitespeed Identity Reconciliation Service

A backend service that identifies and reconciles customer identities based on email and phone number, as per the Bitespeed Backend Task requirements.

This service ensures that:

A customer can have multiple contact entries

The oldest contact is treated as primary

All other linked contacts are treated as secondary

If two primary contacts become connected, the older one remains primary

The system always returns a consolidated identity response

📌 Tech Stack

Node.js

Express

TypeScript

Prisma

PostgreSQL (Neon)