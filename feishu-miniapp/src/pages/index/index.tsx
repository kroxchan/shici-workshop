import React, { useEffect, useRef, useState } from 'react';
import { Button, Text, View, WebView } from '@tarojs/components';
import workshop from '../../../workshop.config.json';
import styles from './index.module.scss';

const WorkshopPage: React.FC = () => {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const active = useRef({ mounted: true, attempt: 0 });

  useEffect(() => {
    active.current.mounted = true;
    return () => { active.current.mounted = false; };
  }, []);

  const onError = () => {
    if (!active.current.mounted || active.current.attempt !== attempt) return;
    active.current.mounted = false;
    console.error('[WorkshopEntry] Web page load failed');
    setFailed(true);
  };

  const onLoad = () => {
    if (!active.current.mounted || active.current.attempt !== attempt) return;
    console.info('[WorkshopEntry] Web page loaded; client gameplay validation is separate');
  };

  const retry = () => {
    const next = active.current.attempt + 1;
    active.current = { mounted: true, attempt: next };
    setAttempt(next);
    setFailed(false);
  };

  if (failed) {
    return (
      <View className={styles.errorPage}>
        <View className={styles.errorCard}>
          <Text className={styles.title}>暂时无法打开工坊</Text>
          <Text className={styles.description}>请检查网络后重试。如仍无法进入，请联系应用管理员。</Text>
          <Button className={styles.retryButton} onClick={retry}>重新进入</Button>
        </View>
      </View>
    );
  }

  return (
    <WebView
      key={attempt}
      src={workshop.url}
      onLoad={onLoad}
      onError={onError}
    />
  );
};

export default WorkshopPage;
