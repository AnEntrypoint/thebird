const DELIMITER = /(?<!<)<<(?!<)-?\s*(['"]?)([A-Za-z_][\w.-]*)\1/;

export const heredocDelimiter = (line) => {
  const match = line.match(DELIMITER);
  return match ? match[2] : null;
};

export const createHeredocCollector = () => {
  let open = null;
  return {
    feed(command) {
      if (open !== null) {
        const candidate = open.strip ? command.replace(/^\t+/, '') : command;
        if (candidate === open.delimiter) {
          const text = open.text + command + '\n';
          open = null;
          return { status: 'complete', text };
        }
        open.text += command + '\n';
        return { status: 'open' };
      }
      const delimiter = heredocDelimiter(command);
      if (delimiter !== null) {
        open = { delimiter, strip: /<<-/.test(command), text: command + '\n' };
        return { status: 'open' };
      }
      return { status: 'none' };
    },
    pending() {
      return open !== null;
    },
    reset() {
      open = null;
    },
  };
};
