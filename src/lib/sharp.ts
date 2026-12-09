import "server-only";
import sharp from "sharp";

/*
 * One shared, low-memory sharp. The app runs in a 512Mi container: sharp's default
 * cache (up to 50 MB of decoded images) and one thread per CPU only add memory there.
 * Import sharp from here, never from "sharp" directly.
 */
sharp.cache(false);
sharp.concurrency(1);

export default sharp;
