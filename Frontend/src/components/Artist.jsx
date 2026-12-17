import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Play, Search, X, Sparkles, Music2 } from "lucide-react";
import { API_URL } from '../config.js';

const ARTIST_SEARCH_CACHE_KEY = "vc_artist_search_cache";

const readArtistCache = (query) => {
  try {
    const raw = sessionStorage.getItem(ARTIST_SEARCH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.query === query ? parsed.results : null;
  } catch {
    return null;
  }
};

const writeArtistCache = (query, results) => {
  try {
    sessionStorage.setItem(ARTIST_SEARCH_CACHE_KEY, JSON.stringify({ query, results }));
  } catch {
    // Ignore storage quota errors
  }
};

const getValidImage = (imageObj) => {
  if (!imageObj) return 'https://ik.imagekit.io/VibeCast/images/default-artist.jpg';
  if (typeof imageObj === 'string') return imageObj;
  if (Array.isArray(imageObj)) return imageObj[imageObj.length - 1]?.url || imageObj[imageObj.length - 1]?.link || imageObj[0]?.url;
  return imageObj.url || imageObj.link || 'https://ik.imagekit.io/VibeCast/images/default-artist.jpg';
};

const Artists = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const searchTerm = searchParams.get("q") || "";
  const initialQuery = searchTerm.trim();
  const initialCached = initialQuery ? readArtistCache(initialQuery) : null;

  const [displayArtists, setDisplayArtists] = useState(() => initialCached || []);
  const [isLoading, setIsLoading] = useState(() => !initialCached);

  const handleSearchChange = (value) => {
    setSearchParams(value ? { q: value } : {}, { replace: true });
  };

  useEffect(() => {
    const q = searchTerm.trim();
    const controller = new AbortController();

    if (!q) {
      const fetchDefaults = async () => {
        setIsLoading(true);
        try {
          const res = await fetch(`${API_URL}/api/artists/default`, { signal: controller.signal });
          if (res.ok) {
            const data = await res.json();
            const list = Array.isArray(data?.data) ? data.data : [];
            const formatted = list.map(artist => ({
              name: artist.name,
              image: getValidImage(artist.image),
              genre: artist.genre
            }));
            setDisplayArtists(formatted);
          } else {
            setDisplayArtists([]);
          }
        } catch (error) {
          if (error.name === "AbortError") return;
          console.error("Failed to load default artists:", error);
          setDisplayArtists([]);
        } finally {
          if (!controller.signal.aborted) setIsLoading(false);
        }
      };
      fetchDefaults();
      return () => controller.abort();
    }

    const cached = readArtistCache(q);
    if (cached) {
      setDisplayArtists(cached);
      setIsLoading(false);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/artists/search?query=${encodeURIComponent(q)}`, {
          signal: controller.signal
        });
        if (res.ok) {
          const data = await res.json();
          const apiArtists = Array.isArray(data?.data?.results) ? data.data.results : [];

          const formatted = apiArtists.map(artist => ({
            name: artist.title || artist.name,
            image: getValidImage(artist.image),
            genre: artist.role || artist.description || "Artist"
          }));

          setDisplayArtists(formatted);
          writeArtistCache(q, formatted);
        } else {
          setDisplayArtists([]);
        }
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Failed to search artists:", error);
        setDisplayArtists([]);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }, 500);

    return () => {
      clearTimeout(delayDebounce);
      controller.abort();
    };
  }, [searchTerm]);

  return (
    <div className="w-full min-h-screen text-white bg-black relative overflow-hidden">
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#2a2a2a_1px,transparent_1px),linear-gradient(to_bottom,#2a2a2a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_110%)] top-1/2 transform perspective-500 rotateX(60deg) origin-top h-[150vh] opacity-30"></div>
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden">
          <div className="absolute top-[-10%] left-[20%] w-[500px] h-[500px] bg-purple-900/20 rounded-full blur-[100px] animate-pulse"></div>
          <div className="absolute bottom-[10%] right-[10%] w-[400px] h-[400px] bg-pink-900/20 rounded-full blur-[100px] animate-pulse delay-700"></div>
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 pt-32 pb-32">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <h1 className="text-5xl md:text-6xl font-black tracking-tighter mb-2">
              <span className="text-white">Discover</span>{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500">Artists</span>
            </h1>
            <p className="text-gray-400 text-lg flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-pink-400" />
              Search millions of global and regional artists.
            </p>
          </div>

          <div className="relative group w-full md:w-80 z-20">
            <div className="absolute -inset-0.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-full blur opacity-30 group-hover:opacity-60 transition duration-300"></div>
            <div className="relative flex items-center bg-[#121212] border border-white/10 rounded-full px-4 py-3">
              <Search className="w-5 h-5 text-gray-400 group-focus-within:text-pink-400 transition-colors" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search any artist..."
                className="w-full bg-transparent border-none outline-none text-white placeholder-gray-500 ml-3"
              />
              {searchTerm && (
                <X onClick={() => handleSearchChange("")} className="w-5 h-5 text-gray-500 hover:text-white cursor-pointer" />
              )}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-gray-400 mt-4 font-bold tracking-widest uppercase text-sm">Loading Artists...</p>
          </div>
        ) : displayArtists.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 sm:gap-8">
            {displayArtists.map((artist, idx) => (
              <div
                key={idx}
                onClick={() => navigate(`/artist/${encodeURIComponent(artist.name)}`, { state: { image: artist.image } })}
                style={{ animationDelay: `${idx * 50}ms` }}
                className="group relative flex flex-col items-center animate-fadeInUp opacity-0 fill-mode-forwards cursor-pointer"
              >
                <div className="absolute inset-0 bg-gradient-to-b from-pink-600/0 to-purple-600/0 group-hover:from-pink-600/20 group-hover:to-purple-600/20 rounded-2xl transition-all duration-500 -z-10 blur-xl"></div>
                <div className="relative w-full aspect-square mb-4 rounded-full overflow-hidden shadow-lg ring-4 ring-transparent group-hover:ring-pink-500/30 transition-all duration-300">
                  <img
                    src={artist.image}
                    alt={artist.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[2px]">
                    <div className="w-12 h-12 bg-[#1db954] rounded-full flex items-center justify-center shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                      <Play className="w-6 h-6 text-black fill-current ml-1" />
                    </div>
                  </div>
                </div>
                <div className="text-center z-10 w-full px-2">
                  <h3 className="font-bold text-white text-lg truncate group-hover:text-pink-400 transition-colors">
                    {artist.name}
                  </h3>
                  <div className="flex items-center justify-center gap-1 mt-1">
                    <Music2 className="w-3 h-3 text-gray-500 group-hover:text-pink-500 transition-colors" />
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide group-hover:text-white transition-colors truncate">
                      {artist.genre}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500">
            <Search className="w-16 h-16 mb-4 opacity-20" />
            <p className="text-xl font-bold">No artists found</p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fadeInUp { animation: fadeInUp 0.6s ease-out forwards; }
        .fill-mode-forwards { animation-fill-mode: forwards; }
      `}</style>
    </div>
  );
};

export default Artists;