import { scenes } from "./HelpScenes.js";

export const helpTopics = [
  {
    title: "Bloop basics",
    intro:
      "Bloop connects two or more browsers for a live session. One person hosts it and everyone else joins by invitation.",
    items: [
      [
        "What can I do with Bloop?",
        "Send a folder to a friend, move photos between your own devices or meet in a room to talk and share files. Both sides need to keep Bloop open. A live link won’t hold a copy for later.",
        scenes.basics,
      ],
      [
        "Do I need an account?",
        "No. Pick a display name on your first visit. Your name and avatar are saved only in this browser. Other people see your chosen name when you join.",
        scenes.account,
      ],
      [
        "How do I change my profile or theme?",
        "Open your avatar at the top right. Edit your display name, pick another avatar or choose light, dark or system appearance. System follows your device.",
        scenes.profile,
      ],
      [
        "Do my files go through a server?",
        "The Bloop server helps the browsers find each other. Files travel over an encrypted connection between browsers. Bloop doesn’t keep a cloud copy. Anyone who saves a file can keep it after the session ends.",
        scenes.direct,
      ],
    ],
  },
  {
    title: "Choose an action",
    intro:
      "Start on the home screen. If you already have an invitation, open the link or use Scan. Otherwise, choose what you want to share.",
    items: [
      [
        "When should I use Send?",
        "Choose Send for a one-way handoff. Use Choose files or Choose folder, or drop files onto the page. Review the list and remove anything private before you create the link.",
        scenes.send,
      ],
      [
        "What makes Connect different?",
        "Choose Connect when both sides need to send files. You can also message each other, share a location or start a call if the host allows it.",
        scenes.connect,
      ],
      [
        "When should I choose Call?",
        "Use Call for voice, video or screen sharing. If you’ll also need to exchange files, choose Connect with calls enabled.",
        scenes.call,
      ],
      [
        "How many people can join?",
        "Send has room for up to ten recipients. A call fits up to four people including you. More simultaneous downloads share the sender’s upload speed.",
        scenes.capacity,
      ],
    ],
  },
  {
    title: "Link options",
    intro:
      "Before you select Create live link, open More options. Choose who can join, what they can do and how long the invitation lasts.",
    items: [
      [
        "How long should my link last?",
        "Under Link expiry, choose This session, 5 minutes, 15 minutes, 1 hour or 24 hours. Give your guests enough time to join and finish. Even a 24-hour link needs the host to stay online.",
        scenes.expiry,
      ],
      [
        "Should I approve each recipient?",
        "Keep Approve each recipient on to review each request. Check with the person separately if you’re unsure. A familiar display name alone doesn’t prove who’s asking.",
        scenes.approval,
      ],
      [
        "Can I limit messages, location and calls?",
        "In Connect, turn off anything you don’t need. Location sharing starts disabled. Allowing it makes the control available. Each person still chooses whether to share.",
        scenes.permissions,
      ],
      [
        "How do I set a password?",
        "Turn on Set a password and enter one before creating the link. Tell your guest separately, for example by phone. Keep the password out of the message containing the invitation.",
        scenes.password,
      ],
      [
        "Should I turn on tampering protection?",
        "Turn it on if you can compare four emojis with your guest over a trusted channel. It’s optional and off by default. See Tampering protection after you connect.",
        scenes.protection,
      ],
    ],
  },
  {
    title: "Invite and join",
    intro:
      "The host creates the invitation. Guests use either the link or the QR code to reach the same session.",
    items: [
      [
        "How do I share my invitation?",
        "Select Create live link. Under Invite people, use Copy link or Share link for a private message. For a device nearby, choose Show QR code. Keep the code out of public photos and screen shares.",
        scenes.invite,
      ],
      [
        "How do I scan a QR code?",
        "On the receiving device, select Scan and then Start camera. For a screenshot, use Choose QR image instead. Select Open invitation if you trust the sender. If scanning fails, ask for the link.",
        scenes.scan,
      ],
      [
        "How do I join someone’s session?",
        "Open the invitation. Enter your display name if asked and the password if required. Choose Join session. If approval is on, wait for the host to select Admit.",
        scenes.join,
      ],
      [
        "Why am I waiting for approval?",
        "The host needs to review your request. Tell them which display name you used. If the link has expired or the host has stopped the session, ask for a fresh invitation.",
        scenes.wait,
      ],
    ],
  },
  {
    title: "Tampering protection",
    intro:
      "If the host enabled this optional check, compare the codes before sharing. Otherwise, you can go straight to sharing files and talking.",
    items: [
      [
        "Why do I see four emojis?",
        "Each browser independently turns information from the connection’s keys into four emojis. Comparing them helps you spot a connection that may have been intercepted.",
        scenes.code,
      ],
      [
        "How do we compare them?",
        "Find the code for the same pair of devices. Compare all four in order, side by side or over a separate call you trust. Don’t rely on the chat you’re checking.",
        scenes.compare,
      ],
      [
        "What if all four match?",
        "A match is a good sign that you’re checking the same connection. Confirm who you’re speaking with before you send anything private.",
        scenes.same,
      ],
      [
        "What if even one is different?",
        "Stop the session and don’t send files. Contact the person separately, start again on a network you trust and compare the new codes.",
        scenes.different,
      ],
      [
        "Does a match prove someone’s identity?",
        "No. This checks a connection. Someone can still choose a familiar name or avatar. Confirm the person separately and admit only the guests you expect.",
        scenes.identity,
      ],
      [
        "Why did the emojis change?",
        "Reconnecting can create new keys and a new code. Compare the two current screens again. Yesterday’s screenshot won’t help with today’s connection.",
        scenes.fresh,
      ],
    ],
  },
  {
    title: "Share and talk",
    intro:
      "Once connected, choose what to send or accept. Keep both pages open until the transfer or call is finished.",
    items: [
      [
        "How do I download a file?",
        "In a shared list, choose Download beside the file you want. For an incoming offer, check the name and size, then select Accept or Decline. Download requested means the browser was asked to save it. Check your browser’s downloads for the result.",
        scenes.download,
      ],
      [
        "Can I pause a transfer?",
        "Select Pause during a transfer and Resume when you’re ready. If it says Paused on the other device, ask the other person to resume. Cancel stops the transfer.",
        scenes.pause,
      ],
      [
        "How do I send a message or location?",
        "In Connect, check the To field before sending a message. If location is enabled, use Share location and approve the browser prompt. Live sharing lasts up to 15 minutes. Choose Stop sharing location to finish early.",
        scenes.location,
      ],
      [
        "How do I start a call or share my screen?",
        "Choose Start voice call or Start video call and allow the devices you need. Your guest selects Accept call. For screen sharing, choose only the window or tab you want others to see. Use Stop sharing screen when done.",
        scenes.screen,
      ],
      [
        "How do I end a session?",
        "Guests choose Leave session. The host chooses Stop session to end it for everyone. Closing or refreshing the page disconnects you and can interrupt downloads. Check that everyone has saved their files first.",
        scenes.close,
      ],
    ],
  },
  {
    title: "Fix a problem",
    intro:
      "Start with the symptom you see. Before refreshing, check whether anyone is still downloading.",
    items: [
      [
        "It won’t connect. What can I try?",
        "Check that the host still has Bloop open and that you have the latest link. Try Retry connection if available. Use a current browser over HTTPS or try another network. Some networks block direct connections.",
        scenes.retry,
      ],
      [
        "Is there a file size limit?",
        "The practical limit depends on the browser, available storage and network. Free up disk space on the receiving device and try a smaller file first. For large transfers, try desktop Chrome or Edge.",
        scenes.size,
      ],
      [
        "Why can’t I use my camera or microphone?",
        "Check the site permissions in your browser and the device’s privacy settings. Close other apps using the camera and try again. For Scan, you can use a saved QR image or an invitation link instead.",
        scenes.camera,
      ],
      [
        "Someone joined who shouldn’t have. What now?",
        "Choose Block device and wait for confirmation before sharing the new link. If blocking fails, the old link may still work. Retry Block device or use Stop session. Blocking can’t take back a file someone already saved.",
        scenes.block,
      ],
    ],
  },
];
