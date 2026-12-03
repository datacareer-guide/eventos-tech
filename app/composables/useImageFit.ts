/**
 * Image fit for a fixed 2:1 slot.
 *
 * A photo banner should fill the slot, but a wordmark or a portrait logo loses
 * its text when cropped, and event art is full of wide title strips. The ratio
 * is read from the decoded image, so the rule needs no extra field in the
 * content schema: moderate banners (2.4:1 and up) and portrait logos (1:1 and
 * below) are letterboxed, everything else is cropped to fill. Past 4.5:1,
 * letterboxing a LinkedIn strip would leave a sliver on a 2:1 slot, so that
 * case keeps the crop and the card shows the centre of the artwork.
 *
 * The check also runs on mount, because an image already complete before
 * hydration never fires `load` on the component's listener.
 */
export function useImageFit() {
  const imgEl = ref<HTMLImageElement | null>(null)
  const ratio = ref(0)

  function read(el: HTMLImageElement | null | undefined): void {
    if (el?.naturalWidth && el.naturalHeight) ratio.value = el.naturalWidth / el.naturalHeight
  }

  function onImageLoad(event: Event): void {
    read(event.target as HTMLImageElement | null)
  }

  onMounted(() => read(imgEl.value))

  const letterboxed = computed(() => {
    const r = ratio.value
    // The approved direction contains anything that is not a normal banner:
    // a very wide strip of type is a logo, and cropping cuts letters off.
    return r > 0 && (r >= 2.4 || r <= 1)
  })

  return {
    imgEl,
    onImageLoad,
    letterboxed,
    fitClass: computed(() => (letterboxed.value ? 'object-contain' : 'object-cover')),
  }
}
