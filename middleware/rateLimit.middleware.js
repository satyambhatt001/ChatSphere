// Small in-memory rate limiter (per IP + route). Fine for one server process.
const hits = new Map();

export function rateLimit({ windowMs = 10 * 60 * 1000, max = 20 } = {}) {
    return (req, res, next) => {
        const key = `${req.ip}:${req.baseUrl}${req.path}`;
        const now = Date.now();
        const entry = hits.get(key);
        if (!entry || entry.reset < now) {
            hits.set(key, { count: 1, reset: now + windowMs });
            return next();
        }
        entry.count += 1;
        if (entry.count > max) {
            const wait = Math.ceil((entry.reset - now) / 60000);
            return res.status(429).json({ error: `Too many attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.` });
        }
        next();
    };
}

// Forget old entries now and then
setInterval(() => {
    const now = Date.now();
    for (const [ key, entry ] of hits) if (entry.reset < now) hits.delete(key);
}, 60 * 1000).unref();
