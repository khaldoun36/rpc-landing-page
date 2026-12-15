<script setup lang="ts">
// A label, the control passed in, and that field's error. The control gets `id` and `describedby` back from the
// slot, so a screen reader reads the error together with the field.
defineProps<{
  id: string;
  label: string;
  error?: string;
  optional?: boolean;
}>();
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :for="id" class="text-xs tracking-wider uppercase">
      {{ label }}
      <span v-if="optional" class="normal-case">(optional)</span>
    </label>
    <slot :id="id" :describedby="error ? `${id}-error` : undefined" />
    <!-- Terracotta passes contrast on Vanilla at this size; the message itself says what is wrong. -->
    <p v-if="error" :id="`${id}-error`" class="text-sm text-accent-003">
      {{ error }}
    </p>
  </div>
</template>
