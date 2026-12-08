<template>
  <!-- Sits directly under FeaturedDrop and shares its bottom border, so only border-b here (no doubled line).
       Same breakout + subgrid pattern; scroll-mt clears the sticky header when jumping to #our-story. -->
  <section
    id="our-story"
    aria-labelledby="our-story-title"
    class="breakout mb-16 grid scroll-mt-16 grid-cols-subgrid border-b text-primary md:mb-24 lg:mb-32 lg:scroll-mt-17"
  >
    <!-- Equal split from lg; padding lives in the columns so the copy's border-l meets both section borders. -->
    <div class="col-[content-container] grid lg:grid-cols-2">
      <!-- 4:5 portrait (export ~1600×2000): exact on desktop, cropped to a square when stacked. Centred beside the copy. -->
      <div class="pt-8 lg:self-center lg:pr-8 lg:pb-8">
        <!-- Placeholder: swap the div for <NuxtImg src="…" alt="…" class="aspect-square size-full object-cover object-center lg:aspect-[4/5]" />;
             change object-center (e.g. object-[50%_30%]) to choose what stays in view in the square crop. -->
        <div
          role="img"
          aria-label="The Roasted Positivity Club founders"
          class="grid aspect-square place-items-center border bg-primary/5 lg:aspect-[4/5]"
        >
          <span aria-hidden="true" class="text-sm uppercase">
            Founders Photo Placeholder
          </span>
        </div>
      </div>

      <div class="py-12 lg:border-l lg:py-16 lg:pl-12">
        <div class="flex max-w-[65ch] flex-col gap-6 text-md">
          <h2
            id="our-story-title"
            class="text-display-xs font-medium md:text-display-sm"
          >
            Our story started with a gift.
          </h2>

          <p>
            Khaldoon began sharing bags of beans from his favourite UAE roasters
            with friends and family. The reaction was almost always the same.
            Where can I get this? Can you get me another bag? He'd send them the
            roaster's address, only to hear from them a week later asking him to
            just buy it for them instead.
          </p>
          <p class="font-heading text-xl font-medium">Fair enough.</p>
          <p>
            Buying good coffee shouldn't feel like homework. Walk into a
            roastery and you'll find shelves of beans, tasting notes, and words
            like washed, anaerobic and stone fruit. All wonderful things, but a
            lot to take in when all you want is a really good cup of coffee. We
            figured we'd do the choosing for you.
          </p>
          <p>
            The name came from Anthony, and it makes sense if you've ever spent
            time around us at the gym. We roast each other constantly, laugh at
            questionable jokes, and somehow always walk out in a better mood.
            That's the positivity we mean. Not pretending every day is great,
            but having good people around who make even the difficult ones a
            little lighter.
          </p>
          <p>
            We started in the UAE for a reason. Around here, coffee has always
            been about more than what's in the cup. It's about the person
            pouring it, the people sitting across from you, and the
            conversations that happen along the way.
          </p>
          <p class="font-heading text-xl font-medium">
            The beans matter. The company matters more.
          </p>
          <p class="font-heading text-xl font-medium">
            So make two cups and go find someone to talk to.
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
