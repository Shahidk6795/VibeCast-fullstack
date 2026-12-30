import React, { useContext, useEffect, useState, useCallback } from "react";
import { PlayerContext } from "../context/PlayerContext";
import { AuthContext } from "../context/AuthContext";
import { Shuffle, SkipBack, Play, Pause, SkipForward, Volume2, VolumeX, Heart, PlusCircle } from "lucide-react";
import AddToPlaylistModal from './AddToPlaylistModal';
import { API_URL } from "../config.js";
import { LIKE_EVENT, pendingLike, setLike } from "../utils/likes";

const formatTime = (sec) => {
  if (!sec || isNaN(sec)) return "0:00";
  const minutes = Math.floor(sec / 60);
  const seconds = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
};

const GlobalMiniPlayer = () => {
  const { user, token, openAuthModal } = useContext(AuthContext) || {};
  const [isLiked, setIsLiked] = useState(false);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);
  const [dragTime, setDragTime] = useState(null);

  const {
    playlist,
    currentSongIndex,
    isPlaying,
    playPause,
    nextSong,
    prevSong,
    progress,
    duration,
    seekSong,
    isShuffle,
    toggleShuffle,
    volume,
    setVolume
  } = useContext(PlayerContext);

  const currentSong = playlist?.[currentSongIndex];
  const currentAudioUrl = currentSong?.audio_url || currentSong?.path;
  const email = user?.email || "";

  const authHeaders = useCallback(() => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }), [token]);

  useEffect(() => {
    setIsLiked(Boolean(pendingLike(email, currentAudioUrl)));
    if (!currentAudioUrl || !email || !token) return;

    let stale = false;
    const onLike = ({ detail }) => {
      if (detail.email !== email || detail.track.path !== currentAudioUrl) return;
      stale = true;
      setIsLiked(detail.liked);
    };
    window.addEventListener(LIKE_EVENT, onLike);

    const checkLikeStatus = async () => {
      try {
        const res = await fetch(`${API_URL}/api/likes/check`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ email, audio_url: currentAudioUrl })
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!stale) setIsLiked(pendingLike(email, currentAudioUrl) ?? Boolean(data.isLiked));
      } catch (e) {
        console.error("Failed to check like status", e);
      }
    };
    checkLikeStatus();

    return () => {
      stale = true;
      window.removeEventListener(LIKE_EVENT, onLike);
    };
  }, [currentAudioUrl, email, token, authHeaders]);

  useEffect(() => {
    if (playlist && playlist.length > 0) {
      window.focus();
      if (document.activeElement && document.activeElement.tagName === "BUTTON") {
        document.activeElement.blur();
      }
    }
  }, [playlist]);

  const handleLikeSong = useCallback((e) => {
    e.stopPropagation();
    if (!email || !token) {
      openAuthModal?.();
      return;
    }
    setLike({ email, token, track: currentSong, liked: !isLiked });
  }, [email, token, openAuthModal, isLiked, currentSong]);

  if (!playlist?.length || !currentSong) return null;

  return (
    <>
      <div className="fixed bottom-[74px] md:bottom-0 left-0 right-0 h-24 bg-black/95 backdrop-blur-md z-50 flex items-center justify-between px-6 shadow-2xl border-t border-gray-800 transition-all duration-300">

        <div className="hidden md:flex items-center w-[30%] min-w-[200px]">
          <img
            src={currentSong.cover_url || currentSong.image}
            alt={currentSong.title || currentSong.name}
            className="w-14 h-14 object-cover rounded mr-4 shadow-lg animate-pulse-slow"
          />
          <div className="flex flex-col truncate">
            <span className="font-semibold text-white truncate hover:underline cursor-pointer">
              {currentSong.title || currentSong.name}
            </span>
            <span className="text-xs text-gray-400 hover:text-white transition">
              {currentSong.artist || "Unknown Artist"}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center w-full md:w-[40%] max-w-lg">

          <div className="md:hidden text-xs text-gray-300 mb-1 truncate w-64 text-center">
            <span className="text-white font-bold">{currentSong.title || currentSong.name}</span>
            {" - "}{currentSong.artist}
          </div>

          <div className="flex items-center gap-6 mb-2">
            <button
              type="button"
              onClick={() => toggleShuffle()}
              className={`transition ${isShuffle ? "text-[#1db954]" : "text-gray-400 hover:text-white"}`}
              title="Shuffle"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button type="button" onClick={() => prevSong()} className="text-gray-300 hover:text-white transition">
              <SkipBack className="w-5 h-5" fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={() => playPause()}
              className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-transform shadow-lg"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button type="button" onClick={() => nextSong()} className="text-gray-300 hover:text-white transition">
              <SkipForward className="w-5 h-5" fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={handleLikeSong}
              className={`transition transform hover:scale-110 ${isLiked ? "text-[#1db954]" : "text-gray-400 hover:text-white"}`}
              title="Save to Library"
            >
              <Heart className="w-4 h-4" fill={isLiked ? "#1db954" : "none"} />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!email || !token) {
                  openAuthModal?.();
                  return;
                }
                setIsPlaylistModalOpen(true);
              }}
              className="text-gray-400 hover:text-white transition transform hover:scale-110"
              title="Add to Playlist"
            >
              <PlusCircle className="w-5 h-5" />
            </button>
          </div>

          <div className="w-full flex items-center gap-2 text-xs text-gray-400 font-mono">
            <span className="w-10 text-right">{formatTime(dragTime !== null ? dragTime : progress)}</span>

            <input
              type="range"
              min="0"
              max={duration || 0}
              value={dragTime !== null ? dragTime : progress}
              onChange={(e) => setDragTime(Number(e.target.value))}
              onMouseUp={() => {
                if (dragTime !== null) seekSong(dragTime);
                setDragTime(null);
              }}
              onTouchEnd={() => {
                if (dragTime !== null) seekSong(dragTime);
                setDragTime(null);
              }}
              className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-[#1db954] hover:h-1.5 transition-all"
            />

            <span className="w-10">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="hidden md:flex items-center justify-end w-[30%] pr-4 gap-2">
          <button type="button" onClick={() => setVolume(volume === 0 ? 1 : 0)}>
            {volume === 0 ? (
              <VolumeX className="w-5 h-5 text-gray-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-gray-400" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-24 h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-white hover:accent-[#1db954]"
          />
        </div>
      </div>

      <AddToPlaylistModal
        isOpen={isPlaylistModalOpen}
        onClose={() => setIsPlaylistModalOpen(false)}
        track={currentSong}
      />
    </>
  );
};

export default GlobalMiniPlayer;