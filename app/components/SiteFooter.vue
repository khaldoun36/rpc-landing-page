<script setup lang="ts">
// Spotify playlist shown in the footer. Swap in your own PUBLIC playlist: the ID is the part after
// /playlist/ in its share link (open.spotify.com/playlist/<ID>?si=…).
// shortcut: placeholder is Spotify's public "Today's Top Hits"; replace before launch.
const SPOTIFY_PLAYLIST_ID = "37i9dQZF1DXcBWIGoYBM5M";

// Legal name exactly as on the Meydan Free Zone business license (licence 2655172.01).
const LEGAL_NAME = "Roasted Positivity club L.L.C-FZ";
const year = new Date().getFullYear();

// Placeholder profile links; replace with the real accounts.
const socials = [
  {
    label: "Instagram",
    icon: "i-fa7-brands-instagram",
    to: "https://example.com",
  },
  { label: "TikTok", icon: "i-fa7-brands-tiktok", to: "https://example.com" },
];
</script>

<template>
  <!-- Tangerine band on the page grid (its own .grid-layout; before:hidden drops the vertical breakout lines here), framing a
       Vanilla card on the breakout track (same edges as the sections above). No borders; sharp corners throughout. -->
  <footer
    class="grid-layout rounded-none bg-accent-001 py-4 text-primary before:hidden md:py-6 xl:py-8"
  >
    <div
      class="breakout grid gap-12 rounded-none bg-paper p-6 md:p-8 lg:grid-cols-[1fr_1fr_22rem] lg:gap-0 lg:p-12"
    >
      <div class="flex flex-col items-start gap-8 lg:pr-8">
        <UButton
          to="/"
          aria-label="Roasted Positivity Club home"
          class="rounded-none"
        >
          <img
            src="/RPC logo-04.svg"
            alt=""
            width="919"
            height="695"
            class="h-auto w-48 lg:w-56"
          />
        </UButton>
        <ul class="-ml-2 flex gap-1">
          <li v-for="social in socials" :key="social.label">
            <UButton
              :to="social.to"
              external
              target="_blank"
              rel="noopener noreferrer"
              variant="nav"
              :aria-label="social.label"
              class="grid size-10 place-items-center rounded-none"
            >
              <UIcon :name="social.icon" class="size-6" />
            </UButton>
          </li>
        </ul>
      </div>

      <nav aria-label="Footer" class="lg:px-8">
        <ul class="flex flex-col gap-1">
          <li v-for="link in navLinks" :key="link.to">
            <UButton
              :to="link.to"
              variant="nav"
              class="-mx-2 rounded-none px-2 py-1 text-display-xs font-medium"
            >
              {{ link.label }}
            </UButton>
          </li>
        </ul>
      </nav>

      <div class="min-w-[280px] lg:pl-8">
        <!-- Spotify rounds its player ~12px inside the iframe, which we can't style. The iframe is 24px taller and
             pulled up 12px inside this 352px frame, so overflow-hidden crops the curved top/bottom bands: sharp corners,
             352px visible. -->
        <div class="h-[352px] overflow-hidden rounded-none">
          <iframe
            :src="`https://open.spotify.com/embed/playlist/${SPOTIFY_PLAYLIST_ID}`"
            title="Roasted Positivity Club playlist on Spotify"
            width="100%"
            height="376"
            frameborder="0"
            loading="lazy"
            allow="
              autoplay;
              clipboard-write;
              encrypted-media;
              fullscreen;
              picture-in-picture;
            "
            style="border-radius: 0"
            class="-mt-3 block"
          />
        </div>
      </div>

      <p class="text-center text-sm lg:col-span-3 lg:mt-12">
        © {{ year }} {{ LEGAL_NAME }}. All rights reserved.
      </p>
    </div>
  </footer>
</template>
