import nodemailer from "nodemailer";


const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    type: 'OAuth2',
    user: "aryangadhave202@gmail.com",
    clientId: "REDACTED_GOOGLE_CLIENT_ID",
    clientSecret: "REDACTED_GOOGLE_CLIENT_SECRET",
    refreshToken: "REDACTED_REFRESH_TOKEN",
  },
});

transporter.sendMail({
  from:"aryangadhave202@gmail.com",
  to:"aryangadhave202@gmail.com", // send to yourself for testing
  subject: 'Test send',
  text: 'Testing',
}).then(info => console.log('✅ SENT:', info.messageId))
  .catch(err => console.error('❌ FAILED:', JSON.stringify(err, null, 2)));