import * as playlistService from '../services/playlistService.js';
import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
dotenv.config();

const getTokenEmail = (req) => (req.user?.email || '').trim().toLowerCase();

const verifyPlaylistOwner = async (req, res, playlistId) => {
  const tokenEmail = getTokenEmail(req);
  if (!tokenEmail) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }

  const playlist = await playlistService.getPlaylistById(playlistId);
  if (!playlist) {
    res.status(404).json({ error: 'Playlist not found' });
    return null;
  }

  const ownerEmail = (playlist.user_email || '').trim().toLowerCase();
  if (ownerEmail !== tokenEmail) {
    res.status(403).json({ error: 'Forbidden' });
    return null;
  }

  return playlist;
};

export const requirePlaylistOwner = async (req, res, next) => {
  try {
    const playlist = await verifyPlaylistOwner(req, res, req.params.id);
    if (!playlist) return;
    req.playlist = playlist;
    next();
  } catch (err) {
    console.error('Ownership check error:', err);
    res.status(500).json({ error: 'Failed to verify playlist' });
  }
};

export const fetchPlaylistDetails = async (req, res) => {
  try {
    const playlist = await verifyPlaylistOwner(req, res, req.params.id);
    if (!playlist) return;

    if (playlist.cover_url && playlist.cover_url.includes('localhost')) {
      playlist.cover_url = "https://ik.imagekit.io/VibeCast/images/default-playlist.jpg";
    }
    res.json(playlist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const addPlaylist = async (req, res) => {
  const tokenEmail = getTokenEmail(req);
  if (!tokenEmail) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const name = String(req.body.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'Playlist name is required' });
  }

  try {
    const id = await playlistService.createPlaylist(tokenEmail, name);
    res.status(201).json({ id, name, user_email: tokenEmail });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create playlist' });
  }
};

export const fetchUserPlaylists = async (req, res) => {
  const tokenEmail = getTokenEmail(req);
  if (!tokenEmail) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const requestedEmail = req.params.email
    ? decodeURIComponent(req.params.email).trim().toLowerCase()
    : tokenEmail;

  if (requestedEmail !== tokenEmail) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    let playlists = await playlistService.getPlaylistsByUser(tokenEmail);

    const defaultImage = "https://ik.imagekit.io/VibeCast/images/default-playlist.jpg";

    playlists = playlists.map(pl => {
      if (pl.cover_url && pl.cover_url.includes('localhost')) {
        pl.cover_url = defaultImage;
      }
      return pl;
    });

    res.json(playlists);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch playlists' });
  }
};

export const editPlaylistName = async (req, res) => {
  try {
    const playlist = await verifyPlaylistOwner(req, res, req.params.id);
    if (!playlist) return;

    await playlistService.updatePlaylistName(req.params.id, req.body.name);
    res.json({ success: true, name: req.body.name });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update playlist name' });
  }
};

export const removePlaylist = async (req, res) => {
  try {
    const playlistId = req.params.id;
    const playlist = await verifyPlaylistOwner(req, res, playlistId);
    if (!playlist) return;

    if (playlist.cover_url && playlist.cover_url.includes('cloudinary.com')) {
      const urlParts = playlist.cover_url.split('/');
      const folderName = urlParts[urlParts.length - 2];
      const fileName = urlParts[urlParts.length - 1].split('.')[0];
      const publicId = `${folderName}/${fileName}`;

      try {
        await cloudinary.uploader.destroy(publicId);
        console.log(`Deleted cover from Cloudinary because playlist was deleted: ${publicId}`);
      } catch (deleteErr) {
        console.error("Failed to delete image during playlist removal:", deleteErr);
      }
    }

    await playlistService.deletePlaylist(playlistId);
    res.json({ message: 'Playlist deleted successfully' });

  } catch (err) {
    res.status(500).json({ error: 'Failed to delete playlist' });
  }
};

export const uploadCover = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const newCoverUrl = req.file.path;
  const playlistId = req.params.id;

  try {
    const { playlist } = req;

    if (playlist.cover_url && playlist.cover_url.includes('cloudinary.com')) {
      const urlParts = playlist.cover_url.split('/');
      const folderName = urlParts[urlParts.length - 2];
      const fileName = urlParts[urlParts.length - 1].split('.')[0];
      const oldPublicId = `${folderName}/${fileName}`;

      try {
        await cloudinary.uploader.destroy(oldPublicId);
        console.log(`Deleted old cover: ${oldPublicId}`);
      } catch (deleteErr) {
        console.error("Failed to delete old image from Cloudinary:", deleteErr);
      }
    }

    await playlistService.updatePlaylistCover(playlistId, newCoverUrl);
    res.json({ cover_url: newCoverUrl });

  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message });
  }
};

export const addTrack = async (req, res) => {
  const playlistId = req.params.id;
  const { title, artist, audio_url, cover_url } = req.body;

  try {
    const playlist = await verifyPlaylistOwner(req, res, playlistId);
    if (!playlist) return;

    const existing = await playlistService.checkTrackInPlaylist(playlistId, audio_url);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Track is already in this playlist' });
    }

    await playlistService.addTrackToPlaylist(playlistId, title, artist, audio_url, cover_url, req.body.duration);
    res.status(201).json({ message: 'Track added to playlist!' });
  } catch (err) {
    console.error("Error adding track to playlist:", err);
    res.status(500).json({ error: 'Failed to add track' });
  }
};

export const fetchTracks = async (req, res) => {
  try {
    const playlist = await verifyPlaylistOwner(req, res, req.params.id);
    if (!playlist) return;

    let tracks = await playlistService.getPlaylistTracks(req.params.id);

    const defaultTrackImage = "https://ik.imagekit.io/VibeCast/images/default-track.jpg";

    tracks = tracks.map(track => {
      if (track.cover_url && track.cover_url.includes('localhost')) {
        track.cover_url = defaultTrackImage;
      }
      return track;
    });

    res.json(tracks);
  } catch (err) {
    console.error("Error fetching playlist tracks:", err);
    res.status(500).json({ error: 'Failed to fetch tracks' });
  }
};

export const removeTrack = async (req, res) => {
  try {
    const playlist = await verifyPlaylistOwner(req, res, req.params.playlistId);
    if (!playlist) return;

    await playlistService.removeTrackFromPlaylist(req.params.playlistId, req.params.trackId);
    res.json({ message: 'Track removed from playlist' });
  } catch (err) {
    console.error("Error removing track:", err);
    res.status(500).json({ error: 'Failed to remove track' });
  }
};

export const addSong = async (req, res) => {
  const { playlist_id, title, artist, audio_url, cover_url } = req.body;
  try {
    const playlist = await verifyPlaylistOwner(req, res, playlist_id);
    if (!playlist) return;

    await playlistService.addTrackToPlaylist(playlist_id, title, artist, audio_url, cover_url, req.body.duration);
    res.json({ message: 'Song added successfully!' });
  } catch (err) {
    console.error("Error adding song:", err);
    res.status(500).json({ error: err.message });
  }
};

export const fetchSongs = async (req, res) => {
  try {
    const playlist = await verifyPlaylistOwner(req, res, req.params.id);
    if (!playlist) return;

    let songs = await playlistService.getPlaylistSongs(req.params.id);

    const defaultTrackImage = "https://ik.imagekit.io/VibeCast/images/default-track.jpg";

    songs = songs.map(song => {
      if (song.cover_url && song.cover_url.includes('localhost')) {
        song.cover_url = defaultTrackImage;
      }
      return song;
    });

    res.json(songs);
  } catch (err) {
    console.error("Error fetching playlist songs:", err);
    res.status(500).json({ error: err.message });
  }
};

export const removeSong = async (req, res) => {
  try {
    const tokenEmail = getTokenEmail(req);
    if (!tokenEmail) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const record = await playlistService.getSongOwnerByTrackId(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Song not found' });
    }

    if ((record.user_email || '').trim().toLowerCase() !== tokenEmail) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await playlistService.removeSongFromPlaylist(req.params.id);
    res.json({ message: 'Song removed!' });
  } catch (err) {
    console.error("Error removing song:", err);
    res.status(500).json({ error: 'Failed to remove song' });
  }
};