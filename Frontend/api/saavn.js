export default async function handler(req, res) {
  try {
    const query = new URLSearchParams(req.query).toString();
    const targetUrl = `https://www.jiosaavn.com/api.php?${query}`;

    const upstream = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    const text = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', 'application/json').send(text);
  } catch (err) {
    res.status(502).json({ error: 'Upstream JioSaavn request failed', details: err.message });
  }
}