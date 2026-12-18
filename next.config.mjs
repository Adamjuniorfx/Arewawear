/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",          // builds a static site into /out (needed for the Android app)
  images: { unoptimized: true },
  trailingSlash: true,
};
export default nextConfig;
