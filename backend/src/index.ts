import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import nodemailer from "nodemailer";

const port = Number(process.env.PORT ?? 3001);
const origins = (process.env.FRONTEND_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

const app = new Elysia()
  .use(cors({ origin: origins }))
  .get("/health", () => ({ ok: true, service: "monolith-backend" }))
  .post(
    "/api/viewing",
    async ({ body, set }) => {
      try {
        await transporter.sendMail({
          from: `"Monolith Viewings" <${process.env.GMAIL_USER}>`,
          to: process.env.RECIPIENT_EMAIL,
          replyTo: body.email,
          subject: `Viewing request: ${body.name}`,
          text: [
            `Name: ${body.name}`,
            `Email: ${body.email}`,
            `Phone: ${body.phone}`,
            `Preferred date: ${body.preferredDate}`,
            `Apartment: ${body.apartment ?? "Not specified"}`,
            "",
            body.message ?? "",
          ].join("\n"),
        });

        await transporter.sendMail({
          from: `"Monolith Viewings" <${process.env.GMAIL_USER}>`,
          to: body.email,
          subject: "We received your viewing request",
          text: `Hi ${body.name}, thanks for booking a viewing at Monolith. We will be in touch soon.`,
        });

        return { success: true };
      } catch (err) {
        console.error("Email send failed:", err);
        set.status = 500;
        return { success: false, error: "Could not send email" };
      }
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        email: t.String({ format: "email" }),
        phone: t.String({ minLength: 5 }),
        preferredDate: t.String({ minLength: 1 }),
        apartment: t.Optional(t.String()),
        message: t.Optional(t.String()),
      }),
    }
  )
  .listen(port);

console.log(`Monolith backend running at http://localhost:${port}`);
