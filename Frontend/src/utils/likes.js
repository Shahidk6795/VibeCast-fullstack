import { API_URL } from "../config.js";
import { showToast } from "./toast";

export const LIKE_EVENT = "vibecast_likes_updated";

// Likes the server has not answered yet
const pending = new Map();

const toLikedTrack = (s) => ({
  name: s.name || s.title,
  artist: s.artist || "Unknown Artist",
  path: s.audio_url || s.path,
  image: s.cover_url || s.image || "",
  duration: s.duration || "--:--"
});

const broadcast = (email, track, liked) =>
  window.dispatchEvent(new CustomEvent(LIKE_EVENT, { detail: { email, track, liked } }));

export const applyLike = (list, { track, liked }) => {
  const rest = list.filter((s) => (s.path || s.audio_url) !== track.path);
  if (!liked) return rest;
  return rest.length === list.length ? [...list, track] : list;
};

// Keeps a slow GET from overwriting a tap that is still being saved
export const withPending = (list, email) =>
  [...pending.values()]
    .filter((entry) => entry.email === email)
    .reduce(applyLike, list);

export const pendingLike = (email, url) => pending.get(`${email}|${url}`)?.liked;

export const setLike = ({ email, token, track: song, liked }) => {
  const track = toLikedTrack(song);
  const key = `${email}|${track.path}`;
  const entry = pending.get(key) || { email, confirmed: !liked, seq: 0, chain: Promise.resolve() };
  const seq = ++entry.seq;
  entry.track = track;
  entry.liked = liked;
  pending.set(key, entry);
  broadcast(email, track, liked);

  entry.chain = entry.chain.then(async () => {
    try {
      const res = await fetch(`${API_URL}/api/likes`, {
        method: liked ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          email,
          audio_url: track.path,
          ...(liked && {
            title: track.name,
            artist: track.artist,
            cover_url: track.image,
            duration: track.duration
          })
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      entry.confirmed = liked;
    } catch (err) {
      console.error("Like request failed:", err);
      if (seq === entry.seq) {
        entry.liked = entry.confirmed;
        broadcast(email, track, entry.confirmed);
        showToast(liked ? "Couldn't save to Liked Songs" : "Couldn't remove from Liked Songs", "error");
      }
    } finally {
      if (seq === entry.seq) pending.delete(key);
    }
  });
};