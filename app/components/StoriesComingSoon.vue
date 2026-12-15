<template>
  <!-- Stands in for the story cards while there are no stories to show (content.config.ts leaves the template
       stories out). The mascot is decoration; the text carries the message. -->
  <div
    class="flex flex-col items-center gap-4 px-4 py-16 text-center text-primary md:py-24"
  >
    <img
      src="/rpc-sun-mascot-standing-wave.svg"
      alt=""
      aria-hidden="true"
      width="850"
      height="1126"
      class="h-28 w-auto select-none md:h-36"
    />
    <p
      class="isolate font-heading text-display-xs font-medium md:text-display-sm"
    >
      <MarkerHighlight>Coming soon</MarkerHighlight>
    </p>
    <p class="max-w-sm text-md">
      The first stories are still brewing. Pour yourself a cup and check back
      soon.
    </p>
  </div>
</template>
