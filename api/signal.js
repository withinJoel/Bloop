import { createServer } from "node:http";
import { createApp } from "../server/App.js";
import { hostedRuntime } from "../server/Runtime.js";
import { attachSignaling } from "../server/Signaling.js";

const config = hostedRuntime();
export default attachSignaling(createServer(createApp(config)), config);
