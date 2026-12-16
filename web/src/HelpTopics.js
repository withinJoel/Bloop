import { scenes } from "./HelpScenes.js";
import { comparison } from "./HelpComparison.js";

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
        "Why use Bloop instead of other file-sharing apps?",
        [
          "One Connect link lets you exchange files, chat, start a voice or video call and share your screen. Enable live location sharing and you can choose who sees your location for up to 15 minutes. Nobody needs an account or an app.",
          "Bloop adds experimental hybrid post-quantum encryption to files and messages. For an extra check, turn on Tampering protection and compare 12 emojis with your guest over a separate channel you trust. Calls and screen sharing use standard WebRTC encryption.",
          "Use Send to share a folder with up to ten people. By default, each guest needs your approval before they see a filename. You can block one device and replace the link while everyone else keeps downloading. Keep both browsers open. Bloop keeps no cloud copy.",
        ].join("\n\n"),
        scenes.whyBloop,
        comparison,
      ],
      [
        "Do I need an account?",
        "No. Follow Jane’s welcome or choose Skip intro, then enter a display name of 1–40 characters. Guests following an invitation go straight to name setup. Your name and avatar are saved only in this browser. If storage is unavailable, settings last just for this visit.",
        scenes.account,
      ],
      [
        "How do I change my profile or theme?",
        "Open your avatar at the top right. Use Edit name, then Save or Cancel. Choose Change avatar to pick a picture. For appearance, choose Light, Dark or System to follow your device.",
        scenes.profile,
      ],
      [
        "Where can I find Jane and the app version?",
        "On the home screen, tap Jane to say hi. Open About below the main actions for the developer credit and version. You can also check the version in your profile.",
        scenes.about,
      ],
      [
        "Do my files go through a server?",
        "Bloop’s app server helps browsers connect without handling your files. Content travels over an encrypted connection, directly or through a TURN relay if one is configured. Bloop doesn’t keep a cloud copy. Anyone who saves a file can keep it after the session ends.",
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
        "Choose Send for a one-way handoff. Use Choose files or, where available, Choose folder. Dropping files or folders on the home screen also opens Send. Review the list before creating your link.",
        scenes.send,
      ],
      [
        "How do I change my file selection?",
        "Check the paths, file count and total size under Files to share. Use Remove beside a file or Clear selection to start again. This leaves your originals alone. Choose up to 1,000 files. If a folder is too deeply nested or its paths are too long, try smaller batches.",
        scenes.selection,
      ],
      [
        "Who sees my local media previews and PDF thumbnails?",
        "Bloop makes small thumbnails on your device for supported images, video frames and the first page of a PDF. Guests with access can see previews in a shared list or offer before downloading. Check the selection for private content. A missing thumbnail doesn’t prevent a download.",
        scenes.preview,
      ],
      [
        "What makes Connect different?",
        "Choose Connect to combine files, messages, location and calls. To let a guest send files back, keep approval on and enable Let them send me files when admitting them.",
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
        "Under Link expiry, choose This session, 5 minutes, 15 minutes, 1 hour or 24 hours. This session lasts up to 24 hours. All links end when the host stops the session. Check the expiry shown with your invitation and stay online until everyone finishes.",
        scenes.expiry,
      ],
      [
        "Should I approve each recipient?",
        "Keep Approve each recipient on to review each request. Check with the person separately if you’re unsure. A familiar display name alone doesn’t prove who’s asking.",
        scenes.approval,
      ],
      [
        "Can I limit messages, location and calls?",
        "In Connect, Allow messages and Allow calls start on. Allow location sharing starts off and requires messages. Turning messages off also turns location off. Each person still decides whether to share. Send and Call have fixed permissions.",
        scenes.permissions,
      ],
      [
        "How do I set a password?",
        "Turn on Set a password and enter one before creating the link. The limit is 256 bytes. Some characters take several bytes. Use the eye button to show or hide the password. Tell your guest separately, for example by phone.",
        scenes.password,
      ],
      [
        "Should I turn on tampering protection?",
        "Turn it on if you can compare 12 emojis with your guest over a trusted channel. It’s optional and off by default. See Tampering protection after you connect.",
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
        "Select Create live link. Under Invite people, use Share link or Copy link. If copying fails, select the link and copy it manually. For a nearby device, choose Show QR code. Press Escape or tap outside to hide it. Keep invitations out of public photos and screen shares.",
        scenes.invite,
      ],
      [
        "How do I scan a QR code?",
        "Select Scan, then Start camera. Use Stop camera to end the preview. For a screenshot, use Choose QR image with a PNG, JPEG or WebP up to 12 MiB. Select Open invitation if you trust the sender. If scanning fails, ask for the link.",
        scenes.scan,
      ],
      [
        "How do I join someone’s session?",
        "Open the invitation. Enter your display name if asked and the password if required. Choose Join session. If approval is on, wait for the host to select Admit.",
        scenes.join,
      ],
      [
        "Why am I waiting for approval?",
        "The host needs to review your request. Tell them which display name you used. Choose Leave session to stop waiting. If the request ends or is declined, use Back to Bloop and ask the host for a fresh invitation.",
        scenes.wait,
      ],
      [
        "How do I admit a guest or change their permissions?",
        "Check the name on the join request. In Connect, open More options before selecting Admit. Review Device permissions for messages, location and calls. Check Let them send me files if needed. Choose Deny for an unexpected request.",
        scenes.admit,
      ],
    ],
  },
  {
    title: "Security",
    intro:
      "You choose who gets in. Bloop protects the data in transit. Here’s what that means when you share something private.",
    items: [
      [
        "What if someone forwards my link?",
        "Keep Approve each recipient on. A forwarded link lets someone ask to join, but you decide whether to admit them. Confirm the person separately first. A familiar name or avatar is easy to copy, and guests may see file names and previews as soon as you admit them.",
        scenes.guestCheck,
      ],
      [
        "Does Bloop store my files?",
        "Bloop’s server helps the browsers find each other. The file travels between them directly or through a relay that carries encrypted traffic. Bloop keeps no cloud copy. Keep your tab open until the other person has saved the file.",
        scenes.fileRoute,
      ],
      [
        "What does hybrid encryption protect?",
        "Your browsers combine two methods to make fresh keys for each connection. One is a post-quantum method designed to help protect recorded transfers against future attacks. This extra layer covers files, names, previews and messages. It’s experimental and awaits independent review. Calls and screen sharing use standard WebRTC encryption.",
        scenes.hybridKeys,
      ],
      [
        "How can I check the connection before sharing?",
        "Start Connect with no files. Under More options, turn on Tampering protection before creating the link. Once connected, tap the QR-style button beside each other’s names. Compare all 12 emojis in order over a separate trusted call. If any differ, stop the session. If they match and you’ve confirmed the person, add your files.",
        scenes.beforeSharing,
      ],
      [
        "Can I take a file back?",
        "Stop session ends access through the live link. Anyone who already saved a copy can keep it. Bloop’s transfer encryption doesn’t protect downloaded files or local recovery copies on disk. On a shared device, check Downloads and clear inactive partial downloads when you’re done.",
        scenes.savedCopy,
      ],
    ],
  },
  {
    title: "Tampering protection",
    intro:
      "If the host enabled this optional check, compare the codes before sharing. Otherwise, go straight to the topic you need.",
    items: [
      [
        "Why do I see 12 emojis?",
        "Each browser independently turns information from the connection’s keys into 12 emojis. Comparing them helps you spot a connection that may have been intercepted.",
        scenes.code,
      ],
      [
        "How do we compare them?",
        "On each device, hover over or tap the QR-style button beside the other person’s name. Compare all 12 in order, side by side or over a separate call you trust. Don’t rely on the chat you’re checking.",
        scenes.compare,
      ],
      [
        "What if all 12 match?",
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
    title: "Transfer files",
    intro:
      "Keep both pages open. A shared list lets guests pick files. A direct offer asks one person to accept or decline.",
    items: [
      [
        "How do I send a file to one person?",
        "When Choose file to send appears under a person’s name in Files, use it to make an individual offer. Dropping files into a session adds them to the shared list instead. In Connect, guests need permission to send. Call sessions don’t carry files.",
        scenes.offer,
      ],
      [
        "How do I download a file?",
        "Choose Download beside a shared file. Other downloads in that list wait until the current one finishes. For an incoming offer, check the name and size, then select Accept or Decline. The browser may stream the download or prepare it locally first.",
        scenes.download,
      ],
      [
        "Can I pause a transfer?",
        "Select Pause during a transfer and Resume when you’re ready. If it says Paused on the other device, ask the other person to resume. Cancel stops the transfer.",
        scenes.pause,
      ],
      [
        "Can I recover an interrupted download?",
        "Before downloading, open Options under the shared list or More options on a file offer. Enable Allow disk recovery to keep temporary data on this device. With compatible storage and valid access, Bloop can reuse matching bytes until link expiry. After a refresh, rejoin and ask the sender to select the same file again.",
        scenes.recovery,
      ],
      [
        "How do I keep or clear a partial download?",
        "When Stop and keep partial appears, use it to stop without discarding saved progress. Accept the matching file again with disk recovery enabled to continue. To remove unused copies, open Local recovery data under People when available and select Clear inactive partial downloads.",
        scenes.cleanup,
      ],
      [
        "What do progress and transfer receipts mean?",
        "Progress shows bytes received, speed and estimated time when available. Disk recovery can show the last verified position. Transfer receipts list the file, byte count and SHA-256 checksum. Download requested means the browser was asked to save the file. Check browser downloads for the final result.",
        scenes.receipt,
      ],
    ],
  },
  {
    title: "Messages and location",
    intro:
      "In Connect, the host decides which devices can use Messages. Check the audience before sending text or sharing your location.",
    items: [
      [
        "How do I send a private or group message?",
        "Under To, choose Everyone or a listed person for a private message. Use Send message or Enter. Shift+Enter adds a line. Send a full web address on its own to make it a link. The host’s browser forwards group messages to other connected guests.",
        scenes.message,
      ],
      [
        "What do typing and delivery updates mean?",
        "Typing means someone is composing a message. Sent means it left your browser. Delivered means the listed device acknowledged it. Unconfirmed means no confirmation arrived. For group messages, a receipt from the host doesn’t tell you whether every guest saw the message.",
        scenes.delivery,
      ],
      [
        "Can I copy or export messages?",
        "Choose Copy text beside a message. If clipboard access fails, copy the selected text manually and choose Done. Export recent messages downloads up to 200 recent entries as Bloop-Messages.json. This file can include private messages and remains on your device after the session.",
        scenes.export,
      ],
      [
        "How do I share or stop my live location?",
        "Select the audience under To, choose Share location and approve the browser prompt. Live sharing lasts up to 15 minutes. Choose Stop sharing location to finish early. To switch audiences, stop first, then select the new audience and share again.",
        scenes.location,
      ],
      [
        "How do I view a location on a map?",
        "Check the coordinates, estimated accuracy and time of the update. Open in OpenStreetMap sends those coordinates to an external map in a new tab. You can read the details inside Bloop without opening the map.",
        scenes.map,
      ],
    ],
  },
  {
    title: "Calls and screens",
    intro:
      "Use Call or a Connect session with calls allowed. Joining the session and accepting a call are separate steps.",
    items: [
      [
        "How do I start or answer a call?",
        "Once connected, the host can select up to three devices. Guests can call the host. Choose Start voice call or Start video call. On an incoming invitation, check the caller and group details, then choose Accept call or Decline call.",
        scenes.ring,
      ],
      [
        "Can I join muted or switch devices?",
        "Open Devices using the gear to choose a microphone and camera. Select Start with microphone and camera off before starting or accepting a call. During the call, use the microphone control to turn it on, mute or unmute. Toggle the camera separately.",
        scenes.devices,
      ],
      [
        "Where can I preview my camera and shared screen?",
        "Look at the bottom right of the call for your local media previews. You · camera shows a mirrored view of your camera. You · screen shows your shared screen. These sources are live in the call. Use Turn camera off or Stop sharing screen to stop each one.",
        scenes.selfView,
      ],
      [
        "How do I share my screen or go fullscreen?",
        "With someone in the call, choose Share screen if available. Select a tab, window or screen. Check the browser’s audio option if offered. Use Cancel screen share while pending or Stop sharing screen once live. Fullscreen enlarges the call on supported devices. Exit fullscreen restores the layout.",
        scenes.screen,
      ],
      [
        "How do I end a session?",
        "End call stops your call. To leave Bloop, guests choose Leave session. The host chooses Stop session to end it for everyone. Closing or refreshing the page disconnects you and can interrupt downloads. Check that everyone has saved their files first.",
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
        "Why can’t I join with my link or password?",
        "Open the full, latest invitation and check the password separately with the host. A wrong password can trigger a notice showing the name you entered. After too many attempts, wait a few minutes. If the session is full, ask the host when a spot will open.",
        scenes.lock,
      ],
      [
        "It won’t connect. What can I try?",
        "Check that the host still has Bloop open and you have the latest link. Choose Retry connection if available. Use a current browser over HTTPS. If the network blocks direct connections, try another permitted network. A phone hotspot may incur data charges.",
        scenes.retry,
      ],
      [
        "Where do I find connection details?",
        "Under People, hover over or focus the Connection details icon beside a connected device. It shows the route, such as Direct or TURN relay. Your browser may also report round-trip time, estimated outgoing capacity and outgoing media use. These estimates can change.",
        scenes.route,
      ],
      [
        "Is there a file size limit?",
        "The practical limit depends on the browser, available storage and network. Free up disk space on the receiving device and try a smaller file first. For large transfers, try desktop Chrome or Edge.",
        scenes.size,
      ],
      [
        "Why can’t I use my camera or microphone?",
        "Check the site permissions in your browser and the device’s privacy settings. Close other apps using the camera and try again. If the browser blocks incoming playback, select Play call media when it appears. For Scan, try a saved QR image or an invitation link.",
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
