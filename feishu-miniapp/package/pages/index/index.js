var workshop = require('../../workshop-config');

Page({
  data: {
    src: workshop.url,
    progressColor: workshop.progressColor,
    mounted: true,
    failed: false,
    attempt: 0
  },

  isCurrent: function (event) {
    if (this._disposed || !this.data.mounted) return false;
    var dataset = event && event.currentTarget && event.currentTarget.dataset;
    if (dataset && dataset.attempt !== undefined) {
      return Number(dataset.attempt) === this.data.attempt;
    }
    return true;
  },

  onWebLoad: function (event) {
    if (!this.isCurrent(event)) return;
    console.info('[WorkshopEntry] Web page loaded; client gameplay validation is separate');
  },

  onWebError: function (event) {
    if (!this.isCurrent(event)) return;
    console.error('[WorkshopEntry] Web page load failed');
    this.setData({ failed: true, mounted: false });
  },

  retry: function () {
    if (this._disposed || !this.data.failed) return;
    this.setData({
      failed: false,
      mounted: true,
      attempt: this.data.attempt + 1
    });
  },

  onUnload: function () {
    this._disposed = true;
  }
});
