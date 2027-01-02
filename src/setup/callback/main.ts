/**
 * The page a sign-in returns to during the setup of a provider over Remote Access.
 *
 * It connects to the server itself and delivers what the service returned with, as the
 * browser that signed in may be another one than the app runs in. The server builds the
 * address of this page: `?flow=<remote id>.<flow id>`, and the service adds its own
 * parameters to it.
 */

import "../../style.css";
import "./page.css";
import { RemoteConnector } from "../../broker";

const FLOW_RE = /^([A-Z3-79]{26})\.([A-Za-z0-9_-]{16,64})$/i;

const title = document.getElementById("title")!;
const message = document.getElementById("message")!;
const server = document.getElementById("server")!;
const action = document.getElementById("action") as HTMLButtonElement;

const params = new URLSearchParams(window.location.search);
// the sign-in is in memory now, keep it out of the history and any later navigation
window.history.replaceState(null, "", window.location.pathname);

const flow = FLOW_RE.exec(params.get("flow") ?? "");
params.delete("flow");

// in a frame another site could trick the user into the click that is asked for
if (!flow || window.top !== window.self) {
  show(
    "This sign-in link is not valid",
    "Go back to Music Assistant and start the setup again."
  );
} else {
  // Anyone can link here with the address of their own server, so nothing is sent until
  // the user says that this sign-in is theirs.
  show(
    "Finish the sign-in",
    "Only continue if you just started this sign-in in Music Assistant yourself. Otherwise someone else could get access to the account you signed in with.",
    { label: "Continue to Music Assistant", run: () => deliver(flow[1], flow[2]) }
  );
  server.textContent = `Remote ID of the server: ${flow[1].toUpperCase()}`;
  server.hidden = false;
}

/**
 * Deliver the sign-in to the server and show how that went.
 *
 * @param remoteId - The Remote ID of the server.
 * @param flowId - The id of the setup the sign-in belongs to.
 */
async function deliver(remoteId: string, flowId: string): Promise<void> {
  show("Finish the sign-in", "One moment…");
  let connector: RemoteConnector | undefined;
  try {
    const status = await new Promise<number>((resolve, reject) => {
      connector = new RemoteConnector(
        () => {},
        (error) => reject(new Error(error))
      );
      connector
        .connect(remoteId.toUpperCase())
        .then(() => connector!.request(`/setup_flow/callback/${flowId}?${params}`))
        .then(resolve, reject);
    });
    if (status === 404) {
      show("This setup has ended", "Go back to Music Assistant and start the setup again.");
      return;
    }
    if (status !== 200) throw new Error(`The server answered with status ${status}`);
    show("Back to Music Assistant", "Go on with the setup there. You can close this window.");
    window.close();
  } catch (error) {
    console.error("Failed to deliver the sign-in:", error);
    show(
      "Music Assistant can't be reached",
      "Check that your server is running and connected to the internet, and try again.",
      { label: "Try again", run: () => deliver(remoteId, flowId) }
    );
  } finally {
    connector?.disconnect();
  }
}

function show(
  heading: string,
  text: string,
  button?: { label: string; run: () => void }
): void {
  server.hidden = true;
  title.textContent = heading;
  message.textContent = text;
  action.hidden = !button;
  action.textContent = button?.label ?? "";
  action.onclick = button?.run ?? null;
}
