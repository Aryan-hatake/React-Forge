import dotenv from "dotenv";
import nodemailer from 'nodemailer'
dotenv.config()


const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        type: 'OAuth2',
        user: process.env.TEST_EMAIL,
        clientSecret: process.env.GOOGLE_SECRET,
        clientId: process.env.GOOGLE_CLIENT,
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
    }
})

transporter.verify((err, success) => {
    if (err) {
        console.error('Error connecting to email server:', err);
    } else {
        console.log('Email server is ready to send messages');
    }
})

export const sendEmail = async(to,userId,avatar) => {
    try {
        const info = await transporter.sendMail({
            from: process.env.TEST_EMAIL,
            to,
            subject: `Account activity detected on react-forge`,
            text: `Thank you for joining the ReactForge Club!

We're thrilled to have you on board. Your sandbox is ready whenever you are.

Happy forging on code! 

— The ReactForge Team`,
html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0; padding:0; background-color:#0f0f0f; font-family: 'Segoe UI', Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f0f0f; padding: 40px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#1a1a1a; border-radius: 12px; overflow:hidden; border: 1px solid #2a2a2a;">
          
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #61dafb, #21a1f1); padding: 32px; text-align:center;">
              <h1 style="margin:0; color:#0f0f0f; font-size:26px; font-weight:800; letter-spacing:-0.5px;">
                ⚛️ ReactForge
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 36px 32px;">
              <h2 style="color:#ffffff; font-size:20px; margin:0 0 16px;">
                Welcome to the Club! 🎉
              </h2>
              <p style="color:#c7c7c7; font-size:15px; line-height:1.6; margin:0 0 16px;">
                Thank you for joining the <strong style="color:#61dafb;">ReactForge Club</strong> — 
                we're genuinely thrilled to have you with us.
              </p>
              <p style="color:#c7c7c7; font-size:15px; line-height:1.6; margin:0 0 24px;">
                Your sandbox is spun up and ready. Spin up a project, break things, 
                rebuild them better — that's what forging is all about.
              </p>

              <div style="text-align:center; margin: 28px 0;">
                <a href="#" style="background: linear-gradient(135deg, #61dafb, #21a1f1); color:#0f0f0f; text-decoration:none; font-weight:700; font-size:15px; padding: 14px 32px; border-radius: 8px; display:inline-block;">
                  Launch Your Sandbox →
                </a>
              </div>

              <p style="color:#61dafb; font-size:16px; font-weight:600; text-align:center; margin: 32px 0 0;">
                Happy forging on code! 🔥
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; border-top: 1px solid #2a2a2a; text-align:center;">
              <p style="color:#666; font-size:12px; margin:0;">
                — The ReactForge Team
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`
        })
    }
    catch(err){
        console.error("Error sending email: ",err)
    }
}

