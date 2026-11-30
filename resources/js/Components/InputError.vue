<script setup>
defineProps({
    message: {
        type: String,
    },
});
</script>

<template>
    <div v-show="message">
        <p class="app-error-text">
            {{ message }}
        </p>
    </div>
</template>
