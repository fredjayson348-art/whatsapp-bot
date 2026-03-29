const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const pino = require('pino');

// ===== REMINDERS STORAGE =====
const reminders = [];

// ===== HELPER: Send message =====
async function sendMessage(sock, jid, text) {
  await sock.sendMessage(jid, { text });
}

// ===== COMMANDS =====
async function handleCommand(sock, msg, text, jid) {
  const args = text.trim().split(' ');
  const command = args[0].toLowerCase();

  // !ping
  if (command === '!ping') {
    await sendMessage(sock, jid, 'Pong! 🏓 Bot is alive!');
  }

  // !help
  else if (command === '!help') {
    await sendMessage(sock, jid,
`🤖 *Grade Bot Commands*

!ping — Check if bot is online
!help — Show this menu
!time — Current date and time
!gpa <score> — Calculate GPA from score
!grade <score> — Get letter grade
!remind <minutes> <message> — Set a reminder
!about — About this bot

_Any other message → AI will answer it!_ 🧠`
    );
  }

  // !time
  else if (command === '!time') {
    const now = new Date().toLocaleString('en-GH', { timeZone: 'Africa/Accra' });
    await sendMessage(sock, jid, `🕐 Current time in Ghana: ${now}`);
  }

  // !gpa
  else if (command === '!gpa') {
    const score = parseFloat(args[1]);
    if (isNaN(score) || score < 0 || score > 100) {
      await sendMessage(sock, jid, '❌ Usage: !gpa <score between 0-100>');
      return;
    }
    let gpa;
    if (score >= 80) gpa = 4.0;
    else if (score >= 70) gpa = 3.0;
    else if (score >= 60) gpa = 2.0;
    else if (score >= 50) gpa = 1.0;
    else gpa = 0.0;
    await sendMessage(sock, jid, `📊 Score: ${score}/100 → GPA: ${gpa}`);
  }

  // !grade
  else if (command === '!grade') {
    const score = parseFloat(args[1]);
    if (isNaN(score) || score < 0 || score > 100) {
      await sendMessage(sock, jid, '❌ Usage: !grade <score between 0-100>');
      return;
    }
    let letter;
    if (score >= 80) letter = 'A 🟢';
    else if (score >= 70) letter = 'B 🔵';
    else if (score >= 60) letter = 'C 🟡';
    else if (score >= 50) letter = 'D 🟠';
    else letter = 'F 🔴';
    await sendMessage(sock, jid, `📝 Score: ${score}/100 → Grade: ${letter}`);
  }

  // !remind
  else if (command === '!remind') {
    const minutes = parseInt(args[1]);
    const reminderText = args.slice(2).join(' ');
    if (isNaN(minutes) || !reminderText) {
      await sendMessage(sock, jid, '❌ Usage: !remind <minutes> <message>\nExample: !remind 10 Take your meds');
      return;
    }
    await sendMessage(sock, jid, `⏰ Reminder set! I'll remind you in ${minutes} minute(s): "${reminderText}"`);
    setTimeout(async () => {
      await sendMessage(sock, jid, `🔔 *REMINDER:* ${reminderText}`);
    }, minutes * 60 * 1000);
  }

  // !about
  else if (command === '!about') {
    await sendMessage(sock, jid,
`🤖 *Grade Bot v1.0*

Built by Fred Jayson
CS Student @ Accra Technical University
Built with Node.js + Baileys

_Powered by Claude AI_ 🧠`
    );
  }

  // Unknown command
  else if (command.startsWith('!')) {
    await sendMessage(sock, jid, `❌ Unknown command: ${command}\nType *!help* to see all commands.`);
  }

  // AI response for normal messages
  else {
    await sendMessage(sock, jid, `🧠 AI coming soon! For now use *!help* to see available commands.`);
  }
}

// ===== MAIN BOT =====
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' })
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('\n📱 Scan this QR code with WhatsApp:\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      console.log('✅ Bot is connected and running!');
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('❌ Connection closed. Reconnecting:', shouldReconnect);
      if (shouldReconnect) startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const jid = msg.key.remoteJid;
    const text = msg.message.conversation ||
                 msg.message.extendedTextMessage?.text || '';

    if (!text) return;

    console.log(`📩 Message from ${jid}: ${text}`);
    await handleCommand(sock, msg, text, jid);
  });
}

startBot();
