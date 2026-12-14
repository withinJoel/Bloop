# Bloop in action

**A designer wants to send a draft to a client. What happens if someone forwards the link?** With approval enabled, the next visitor waits. The sender decides who gets to see the file.

[Try Bloop](https://bloop-flame.vercel.app/) · [File transfer](#1-send-a-file-from-desktop-to-phone) · [Calls](#2-talk-while-you-review) · [More screens](#3-explore-the-rest-of-bloop) · [Test results](EvidencePack.md#release-evidence-checked-on-14-december)

> **Short on time?** Compare the [waiting room](#the-guest-waits-for-approval) with the [transfer result](#the-phone-receives-the-file), then look at the [video call](#2-talk-while-you-review). The maintainer confirmed that the invitations and QR codes pictured here have expired. Create a fresh link to try it yourself.

## 1. Send a file from desktop to phone

### The sender chooses what to share

From **Send**, the sender selects a single image. The file list shows exactly what will be available before the sender creates a link. **Approve each recipient** is enabled. The sender keeps this browser open while the two devices exchange the file over WebRTC.

![Send screen with one 553.8 KiB image selected and a Create live link button](../Screenshots/Send/2.Selected%20A%20File.png)

### One invitation crosses devices

The sender opens the QR code beside the invitation. The phone can join without typing the link. A recipient on another network can also use the copied link.

![Desktop sharing page with one selected image and the expired invitation QR code expanded](../Screenshots/Send/4.Session%20Sharing%20Page%20WIth%20QR%20Code%20Visible.png)

### The guest waits for approval

| 1 · Scan | 2 · Request access | 3 · Wait |
| --- | --- | --- |
| ![Phone camera in Bloop pointed at the laptop QR code](../Screenshots/Scan/2.1.Scanning%20The%20QR%20Code%20Via%20Bloop%20On%20Mobile%20Phone.jpg) | ![Phone invitation with a Join session button](../Screenshots/Send/6.Invitation.jpg) | ![Phone waiting for approval without a file list](../Screenshots/Send/7.Waiting%20Room.jpg) |
| Bloop reads the code. | The guest chooses **Join session**. | The file list stays hidden. |

On the desktop, the sender sees **Deny** and **Admit**. A display name is supplied by the guest. For sensitive files, confirm who is asking through a channel you already trust.

![Sender sees a guest request above the file list with Deny and Admit controls](../Screenshots/Send/8.Host%20Admitting%20Guest.png)

### The phone receives the file

| After admission | Transfer starts | All bytes received |
| --- | --- | --- |
| ![Phone showing the shared image and download control after admission](../Screenshots/Send/9.Guest%20Inside%20The%20Host%20Session.jpg) | ![Phone showing 0 B received and Pause and Cancel controls](../Screenshots/Send/10.%20Guest%20Started%20To%20Download%20The%20Shared%20Files.jpg) | ![Phone reporting 553.8 KiB of 553.8 KiB received and a verified offset of 567,137 bytes](../Screenshots/Send/11.Guest%20Completed%20The%20Download%20Process.jpg) |
| The guest can now see and select the image. | The guest can pause or cancel. | Bloop asks the browser to save the file. |

**What happened after the last frame?** The maintainer opened the saved file successfully. The maintainer also confirmed that expired invitations no longer granted access. Expiry prevents a new join. It leaves the recipient’s saved copy intact.

For an independent check of file integrity, the [browser tests](../tests/e2e/Sharing.spec.js#L228) compare the size and SHA-256 digest of 100 MiB and 256 MiB downloads with their sources.

## 2. Talk while you review

A client can discuss the draft in **Connect** while the file list and messages stay within reach. In this session the remote video fills the main panel, the local preview sits in the lower right and the call controls remain below the video.

![Connect session with remote camera, local preview, call controls and a file panel](../Screenshots/Call/2.Video%20Calling.png)

The maintainer confirmed that **voice and video calls worked**. The [call tests](../tests/e2e/Calls.spec.js) use simulated media to exercise WebRTC in a browser. The screenshot shows the real session layout.

<details>
<summary><strong>See how a guest joins a Connect session</strong></summary>

| Host setup | Before anyone joins |
| --- | --- |
| ![Connect options for approval, messages, location sharing and calls](../Screenshots/Connect/1.Setup.png) | ![Host waiting with voice and video call controls](../Screenshots/Connect/2.Host%20View.png) |

| Guest invitation | Guest waiting room |
| --- | --- |
| ![Guest invited to share files, chat and call](../Screenshots/Connect/3.Invitation.png) | ![Guest waiting for the sender to approve the device](../Screenshots/Connect/4.Waiting%20Room.png) |

The host can review the join request before starting the conversation.

![Host reviewing a Connect request with Deny and Admit buttons](../Screenshots/Connect/5.Host%20Admiting%20Guest.png)

</details>

<details>
<summary><strong>Start with a call</strong></summary>

Use **Call** when the conversation comes first. The host can set an expiry, require approval or add a password before creating the invitation.

![Call setup showing expiry, approval and password options](../Screenshots/Call/1.Setup.png)

</details>

## 3. Explore the rest of Bloop

The home screen offers four starting points. **Connect** opens a shared space, **Send** starts with a file, **Call** starts with a conversation and **Scan** opens an invitation.

![Bloop home with Jane and the Connect, Send, Call and Scan actions](../Screenshots/Home.png)

<details>
<summary><strong>First visit · Meet Jane and choose a display name</strong></summary>

Jane introduces the sharing model before asking for a name. The name is what other participants see during a session.

![Jane introducing herself on the welcome screen](../Screenshots/Onboarding%20Screen%201.png)

| How sharing works | Sender controls |
| --- | --- |
| ![Introduction to sharing without an account](../Screenshots/Onboarding%20Screen%202.png) | ![Onboarding covering file selection, approval and expiry](../Screenshots/Onboarding%20Screen%203.png) |

| Choose a display name | Ready to start |
| --- | --- |
| ![Display name input during setup](../Screenshots/Onboarding%20Screen%204.png) | ![Personalized welcome at the end of onboarding](../Screenshots/Onboarding%20Screen%205.png) |

</details>

<details>
<summary><strong>Send and Scan · Other ways to open a link</strong></summary>

| Before file selection | Live link ready to copy |
| --- | --- |
| ![Empty Send panel with file and folder choices](../Screenshots/Send/1.Setup.png) | ![Live sharing page before the sender expands the QR code](../Screenshots/Send/3.Session%20Sharing%20Page.png) |

| Scan options | Laptop camera |
| --- | --- |
| ![Scan actions expanded on the home screen](../Screenshots/Scan/1.Scan%20Options.png) | ![Bloop on a laptop scanning a phone screen](../Screenshots/Scan/2.2.Scanning%20The%20QR%20Code%20Via%20Bloop%20On%20Laptop.png) |

A phone can also recognize the invitation outside Bloop. Here Google Lens offers to open the link. The same admission rules apply.

<img src="../Screenshots/Scan/2.3.Scanning%20The%20QR%20Code%20Via%20Google%20Scan.jpg" width="300" alt="Google Lens recognizing a Bloop invitation on a laptop">

</details>

<details>
<summary><strong>Profile, help and credits</strong></summary>

| Profile and appearance | Searchable help |
| --- | --- |
| ![Profile panel with display name and system, light and dark appearance choices](../Screenshots/Profile.png) | ![Help panel with topic navigation and an illustrated answer](../Screenshots/Help.png) |

![About Bloop with Jane and developer credits](../Screenshots/About.png)

</details>

---

[Reproduce the handoff](../README.md#try-a-protected-handoff) · [Inspect the architecture](Architecture.md) · [Review deployment and CI](EvidencePack.md#release-evidence-checked-on-14-december)
