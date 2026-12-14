import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import 'allotment/dist/style.css';
import { configureMonacoLoader } from './lib/monaco';
import { Workspace } from './features/workspace/Workspace';
import { theme } from './theme';
import './workspace.css';

configureMonacoLoader();

createRoot(document.getElementById('root')!).render(
  <MantineProvider theme={theme} defaultColorScheme="dark">
    <Notifications position="top-center" />
    <Workspace />
  </MantineProvider>,
);
