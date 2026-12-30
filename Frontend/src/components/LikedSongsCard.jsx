import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from "../context/AuthContext";
import { Heart, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { API_URL } from "../config.js";
import { LIKE_EVENT, applyLike, withPending } from "../utils/likes";

const LikedSongsCard = () => {
  const { user, token, openAuthModal } = useContext(AuthContext) || {};
  const navigate = useNavigate();
  const [liked, setLiked] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const email = user?.email || "";

  useEffect(() => {
    setLiked(null);
    if (!email || !token) return;

    let active = true;
    setIsLoading(true);

    const onLike = ({ detail }) => {
      if (detail.email === email) setLiked(prev => prev && applyLike(prev, detail));
    };
    window.addEventListener(LIKE_EVENT, onLike);

    fetch(`${API_URL}/api/likes/${encodeURIComponent(email)}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(data => {
        if (active) setLiked(withPending(Array.isArray(data) ? data : [], email));
      })
      .catch(error => console.error("Failed to fetch liked songs count:", error))
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener(LIKE_EVENT, onLike);
    };
  }, [email, token]);

  const handleClick = () => {
    if (!email || !token) {
      openAuthModal?.();
      return;
    }
    navigate('/liked-songs');
  };

  return (
    <div
      onClick={handleClick}
      className="w-64 sm:w-72 h-44 rounded-2xl bg-gradient-to-br from-[#450af5] via-[#6d28d9] to-[#c4efd9]/30 p-5 flex flex-col justify-between cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_35px_rgba(69,10,245,0.45)] border border-white/15 group relative flex-shrink-0 overflow-hidden"
    >
      {/* Subtle background watermark */}
      <Heart className="w-28 h-28 text-white/10 fill-white/10 absolute -top-4 -right-4 rotate-12 pointer-events-none group-hover:scale-110 transition-transform duration-500" />

      <div className="relative z-10 w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-inner border border-white/20">
        <Heart className="w-5 h-5 text-white fill-white" />
      </div>

      <div className="relative z-10">
        <h4 className="font-black text-white text-2xl tracking-tight leading-tight">
          Liked Songs
        </h4>
        {email && token && !liked && isLoading ? (
          <div className="h-4 w-24 mt-2 rounded bg-white/25 animate-pulse" />
        ) : (
          <p className="text-xs sm:text-sm text-white/80 font-medium mt-1">
            {!email || !token
              ? "Sign in to view your favourites"
              : !liked
              ? "Tap to view"
              : `${liked.length} ${liked.length === 1 ? "liked song" : "liked songs"}`}
          </p>
        )}
      </div>

      <div className="absolute bottom-4 right-4 z-10 w-11 h-11 rounded-full bg-[#1db954] flex items-center justify-center opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-xl">
        <Play className="w-5 h-5 text-black fill-black ml-0.5" />
      </div>
    </div>
  );
};

export default LikedSongsCard;