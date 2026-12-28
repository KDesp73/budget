import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    // Workaround for Next 16.2.7–16.2.12 dev infinite reload loop (#94634):
    // the debug channel client misreads transferSize === 0 as an HTTP cache
    // restore and calls location.reload() repeatedly. Fixed upstream in 16.3.0.
    reactDebugChannel: false,
  },
};

export default nextConfig;
