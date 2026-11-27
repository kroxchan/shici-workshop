import workshop from '../workshop.config.json';

export default defineAppConfig({
  pages: ['pages/index/index'],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: workshop.backgroundColor,
    navigationBarTitleText: workshop.appName,
    navigationBarTextStyle: 'black',
    backgroundColor: workshop.backgroundColor,
    enablePullDownRefresh: false,
  },
});
