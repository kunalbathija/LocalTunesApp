const { withMainActivity } = require('expo/config-plugins');

const defaultBackHandler = /^([ \t]*)override fun invokeDefaultOnBackPressed\(\) \{[\s\S]*?^\1\}/m;

module.exports = function withBackgroundOnBack(config) {
  return withMainActivity(config, config => {
    const { contents, language } = config.modResults;
    if (language !== 'kt' || !defaultBackHandler.test(contents)) {
      throw new Error('Could not find the default Back handler in Android MainActivity.kt.');
    }

    const newline = contents.includes('\r\n') ? '\r\n' : '\n';
    const updated = contents.replace(defaultBackHandler, (_handler, indent) => [
      'override fun invokeDefaultOnBackPressed() {',
      '  if (!moveTaskToBack(false)) {',
      '    super.invokeDefaultOnBackPressed()',
      '  }',
      '}',
    ].map(line => indent + line).join(newline));

    config.modResults.contents = /\bBuild\./.test(updated)
      ? updated : updated.replace(/^import android\.os\.Build\r?\n/m, '');
    return config;
  });
};
