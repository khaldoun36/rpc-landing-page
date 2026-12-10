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
      <!-- 4:5 frame on desktop, square when stacked. object-top keeps the founders' faces in both crops. Centred beside the copy. -->
      <div class="pt-8 lg:self-center lg:pr-8 lg:pb-8">
        <img
          src="/images/about-us.jpeg"
          alt="The two founders of Roasted Positivity Club standing arm in arm, one giving a thumbs up"
          width="960"
          height="1280"
          loading="lazy"
          decoding="async"
          class="aspect-square w-full border object-cover object-top lg:aspect-[4/5]"
        />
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
            with friends and family. The reaction was almost always the same:
            “Where can I get this?” “Can you get me another bag?” He'd send them
            the roaster's address. A week later, they'd be back, asking him to
            just buy it for them.
          </p>
          <p class="font-heading text-xl font-medium">Fair enough.</p>
          <p>
            Buying good coffee shouldn't feel like homework. Walk into a
            roastery and you'll find shelves of beans, tasting notes, and words
            like “washed,” “anaerobic,” and “stone fruit.” Wonderful things, but
            a lot to take in when all you want is a really good cup of coffee.
            So we figured we'd do the choosing for you.
          </p>
          <p>
            The name came from Anthony, our co-founder, and it makes sense if
            you've ever spent time around us at the gym. We roast each other
            constantly, laugh at questionable jokes, and somehow always walk out
            in a better mood. That's the positivity we mean. Not pretending
            every day is great, but having good people around who make even the
            difficult ones a little lighter.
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
