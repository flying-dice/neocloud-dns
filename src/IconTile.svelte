<script>
  /** A pale tile in the tint with a record's glyph. */
  let { symbol, size = 17 } = $props();
</script>

<span class="ui-list-icon-tile ui-list-icon-tile--tinted" aria-hidden="true">
  <ui-image-view image={symbol} point-size={size} tint-color="currentColor"></ui-image-view>
</span>
