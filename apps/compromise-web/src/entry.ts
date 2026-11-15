import { Runtime } from 'foldkit';

import { startingLanguage } from './LanguageStore';
import { Flags, Message, Model, init, update, view } from './main';

const application = Runtime.makeApplication({
  Model,
  Flags,
  init,
  update,
  view,
  routing: {
    onUrlRequest: (request) => Message.ClickedLink({ request }),
    onUrlChange: (url) => Message.ChangedUrl({ url }),
  },
  container: document.getElementById('root'),
  devTools: {
    Message,
  },
});

Runtime.run(application, { flags: startingLanguage });
