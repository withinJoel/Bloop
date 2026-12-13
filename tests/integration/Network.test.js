import assert from "node:assert/strict";
import test from "node:test";
import { LocalStore } from "../../server/SessionStore.js";
import { Sessions } from "../../server/Sessions.js";

const options = {
  name: "Owner",
  expiry: "5m",
  requireApproval: false,
  scopes: ["connect"],
};
const invite = ({ roomId, inviteToken }) => ({
  roomId,
  inviteToken,
  name: "Guest",
});
const grantsFor = async (api, token) =>
  (await api.authorized("renew", {}, token)).grants;
const networkFor = async (api, token) =>
  (await grantsFor(api, token))[0].network;

test("grants say whether both devices share a public address", async () => {
  const api = new Sessions(new LocalStore());
  const room = await api.create({ ...options }, "192.0.2.10");
  const near = await api.join(invite(room), "192.0.2.10");
  const far = await api.join(invite(room), "198.51.100.7");
  assert.equal(await networkFor(api, near.peerToken), "same");
  assert.equal(await networkFor(api, far.peerToken), "different");
  // The owner sees one grant per guest, each with its own answer.
  const seen = Object.fromEntries(
    (await grantsFor(api, room.peerToken)).map((grant) => [
      grant.peerId,
      grant.network,
    ]),
  );
  assert.deepEqual(seen, { [near.peerId]: "same", [far.peerId]: "different" });
});

test("a missing address is unknown, never an error", async () => {
  const api = new Sessions(new LocalStore());
  const noOwnerAddress = await api.create({ ...options });
  const first = await api.join(invite(noOwnerAddress), "192.0.2.10");
  assert.equal(await networkFor(api, first.peerToken), "unknown");
  const room = await api.create({ ...options }, "192.0.2.10");
  const second = await api.join(invite(room));
  assert.equal(await networkFor(api, second.peerToken), "unknown");
});

test("the same address in two rooms never links them", async () => {
  const api = new Sessions(new LocalStore());
  const first = await api.create({ ...options }, "192.0.2.10");
  const second = await api.create({ ...options }, "192.0.2.10");
  const guest = await api.join(invite(second), "192.0.2.10");
  assert.equal(await networkFor(api, guest.peerToken), "same");
  // The other room's owner has no guests, so no grants and no comparison.
  assert.equal((await grantsFor(api, first.peerToken)).length, 0);
});

test("no response or stored room contains the raw address", async () => {
  const store = new LocalStore();
  const api = new Sessions(store);
  const address = "192.0.2.77";
  const room = await api.create({ ...options }, address);
  const guest = await api.join(invite(room), address);
  const responses = JSON.stringify([
    room,
    guest,
    await grantsFor(api, room.peerToken),
    await grantsFor(api, guest.peerToken),
    await api.authorized("renew", {}, room.ownerToken),
  ]);
  assert.ok(!responses.includes(address));
  assert.ok(!JSON.stringify([...store.records]).includes(address));
});
