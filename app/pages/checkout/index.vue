<script setup lang="ts">
import type { FetchError } from "ofetch";
import CheckoutField from "./components/CheckoutField.vue";

// Direct checkout, used while Shopify is off: one bag per order, because the Ziina link charges a fixed amount.
// The form is posted to /api/orders (worker.ts), which saves the order and messages the shop; then the customer
// is sent to Ziina to pay.
// With Shopify on, this page is left out of the build (`pages.pattern` in nuxt.config.ts).
useSeoMeta({ title: "Checkout", robots: "noindex" });

const form = reactive({
  name: "",
  phone: "",
  emirate: "",
  area: "",
  building: "",
  unit: "",
  notes: "",
  website: "", // honeypot: hidden from people, so only bots fill it in
});
// Asked from the Worker once the page is open; the form shows until the answer is a definite "no".
const inStock = useInStock();
const errors = ref<OrderErrors>({});
const formError = ref("");
const submitting = ref(false);

// Once a submit has failed, each error clears as soon as its field is fixed.
watch(form, () => {
  if (Object.keys(errors.value).length)
    errors.value = validateOrder(form).errors;
});

async function showErrors(found: OrderErrors) {
  errors.value = found;
  await nextTick();
  document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
}

async function submit() {
  if (submitting.value) return;
  formError.value = "";
  const { errors: found } = validateOrder(form);
  if (Object.keys(found).length) return showErrors(found);

  submitting.value = true;
  try {
    await $fetch("/api/orders", { method: "POST", body: form });
    // The button stays disabled while the payment page loads, so a second tap can't place a second order.
    window.location.assign(localProduct.paymentUrl);
  } catch (e) {
    submitting.value = false;
    const data = (e as FetchError<{ error?: unknown; errors?: OrderErrors }>)
      .data;
    if (data?.errors) return showErrors(data.errors);
    // Only the Worker's own replies carry a message. Anything else that answers (Nuxt's dev server, which has no
    // order route and replies `error: true`; an error page from the network) gets the general one.
    formError.value =
      typeof data?.error === "string"
        ? data.error
        : "We couldn't place your order. Please check your connection and try again.";
  }
}

const control =
  "w-full rounded-none border bg-paper px-4 py-3 text-md text-primary focus-visible:outline-2";
</script>

<template>
  <main class="grid-layout text-primary">
    <div class="max-w-2xl pb-16 md:pb-24">
      <h1
        class="pt-16 pb-8 text-display-xs font-medium md:pt-24 md:text-display-md lg:pb-12"
      >
        Checkout
      </h1>

      <section
        aria-label="Order summary"
        class="flex items-center gap-4 border p-4"
      >
        <img
          :src="localProduct.bagImage.url"
          :srcset="localProduct.bagImage.srcset"
          sizes="80px"
          :alt="localProduct.bagImage.altText ?? ''"
          :width="localProduct.bagImage.width"
          :height="localProduct.bagImage.height"
          class="size-20 shrink-0 border bg-primary/5 object-contain"
        />
        <div class="min-w-0 flex-1">
          <h2 class="text-lg font-medium">{{ localProduct.title }}</h2>
          <p class="text-xs tracking-wider uppercase">
            {{ localProduct.subtitle }}
          </p>
        </div>
        <p class="font-heading text-lg whitespace-nowrap tabular-nums">
          {{ formatPrice(localProduct.price) }}
        </p>
      </section>

      <!-- Out of stock: nobody should fill in the form only to be refused, so it gives way to a notice.
           (The homepage button isn't a link then, but this page can still be opened directly.) -->
      <div
        v-if="inStock === false"
        class="mt-8 flex flex-col items-start gap-6 border-t pt-6"
      >
        <p role="status" class="text-lg">
          We're out of stock right now. Check back soon.
        </p>
        <UButton to="/" variant="cta">Back to Home</UButton>
      </div>

      <!-- novalidate: the checks and their messages are ours (shared/utils/order.ts), the same ones the server runs. -->
      <form
        v-else
        novalidate
        class="mt-8 flex flex-col gap-6"
        @submit.prevent="submit"
      >
        <CheckoutField
          id="name"
          v-slot="field"
          label="Full name"
          :error="errors.name"
        >
          <input
            :id="field.id"
            v-model="form.name"
            type="text"
            autocomplete="name"
            required
            :aria-invalid="!!errors.name"
            :aria-describedby="field.describedby"
            :class="control"
          />
        </CheckoutField>

        <CheckoutField
          id="phone"
          v-slot="field"
          label="Phone number"
          :error="errors.phone"
        >
          <input
            :id="field.id"
            v-model="form.phone"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            placeholder="050 123 4567"
            required
            :aria-invalid="!!errors.phone"
            :aria-describedby="field.describedby"
            :class="[control, 'placeholder:text-primary/50']"
          />
        </CheckoutField>

        <fieldset class="flex flex-col gap-6 border-t pt-6">
          <!-- float-left turns the legend into an ordinary child, below the fieldset's top border instead of on it. -->
          <legend class="float-left font-heading text-lg font-medium">
            Delivery address
          </legend>

          <div class="grid gap-6 sm:grid-cols-2">
            <CheckoutField
              id="emirate"
              v-slot="field"
              label="Emirate"
              :error="errors.emirate"
            >
              <div class="relative">
                <select
                  :id="field.id"
                  v-model="form.emirate"
                  autocomplete="address-level1"
                  required
                  :aria-invalid="!!errors.emirate"
                  :aria-describedby="field.describedby"
                  :class="[control, 'appearance-none pr-10']"
                >
                  <option value="" disabled>Choose an emirate</option>
                  <option v-for="emirate in EMIRATES" :key="emirate">
                    {{ emirate }}
                  </option>
                </select>
                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-xs"
                >
                  ▼
                </span>
              </div>
            </CheckoutField>

            <CheckoutField
              id="area"
              v-slot="field"
              label="Area"
              :error="errors.area"
            >
              <input
                :id="field.id"
                v-model="form.area"
                type="text"
                autocomplete="address-level2"
                required
                :aria-invalid="!!errors.area"
                :aria-describedby="field.describedby"
                :class="control"
              />
            </CheckoutField>

            <CheckoutField
              id="building"
              v-slot="field"
              label="Building / villa name or number"
              :error="errors.building"
            >
              <input
                :id="field.id"
                v-model="form.building"
                type="text"
                autocomplete="address-line1"
                required
                :aria-invalid="!!errors.building"
                :aria-describedby="field.describedby"
                :class="control"
              />
            </CheckoutField>

            <CheckoutField
              id="unit"
              v-slot="field"
              label="Apartment / villa number"
              :error="errors.unit"
            >
              <input
                :id="field.id"
                v-model="form.unit"
                type="text"
                autocomplete="address-line2"
                required
                :aria-invalid="!!errors.unit"
                :aria-describedby="field.describedby"
                :class="control"
              />
            </CheckoutField>
          </div>

          <CheckoutField
            id="notes"
            v-slot="field"
            label="Delivery notes"
            optional
            :error="errors.notes"
          >
            <textarea
              :id="field.id"
              v-model="form.notes"
              rows="3"
              :aria-invalid="!!errors.notes"
              :aria-describedby="field.describedby"
              :class="control"
            />
          </CheckoutField>
        </fieldset>

        <!-- Honeypot: off-screen and out of the tab order, so only bots fill it in; the server drops those orders. -->
        <div aria-hidden="true" class="sr-only">
          <label for="website">Leave this field empty</label>
          <input
            id="website"
            v-model="form.website"
            type="text"
            tabindex="-1"
            autocomplete="off"
          />
        </div>

        <p v-if="formError" role="alert" class="text-md text-accent-003">
          {{ formError }}
        </p>

        <div class="flex flex-col gap-3 border-t pt-6">
          <UButton
            type="submit"
            variant="cta"
            class="disabled:pointer-events-none disabled:opacity-50"
            :disabled="submitting"
          >
            {{ submitting ? "Placing Order…" : "Continue to Payment" }}
          </UButton>
          <p class="text-sm">
            You'll pay {{ formatPrice(localProduct.price) }} on Ziina, our
            payment partner, on the next page.
          </p>
        </div>
      </form>
    </div>
  </main>
</template>
