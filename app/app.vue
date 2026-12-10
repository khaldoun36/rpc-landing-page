<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <!-- Header and footer take their own height; the page (<main>) fills the rest on short pages. -->
    <div class="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <SiteHeader />
      <NuxtPage />
      <SiteFooter />
    </div>
  </UApp>
</template>
