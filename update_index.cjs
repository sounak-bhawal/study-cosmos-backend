const fs = require('fs');

let code = fs.readFileSync('src/index.ts', 'utf8');

const catchRegex = /catch\s*\(\s*error\s*\)\s*\{\s*(?:if\s*\(error\s*instanceof\s*Error\)\s*\{\s*throw\s*new\s*Error\(`([^`]+):\s*\$\{error\.message\}`\);\s*\}\s*throw\s*new\s*Error\("([^"]+)"\);|throw\s*error\s*instanceof\s*Error\s*\?\s*new\s*Error\(`([^`]+):\s*\$\{error\.message\}`\)\s*:\s*new\s*Error\("([^"]+)"\);)\s*\}/g;

code = code.replace(catchRegex, (match, m1, m2, m3, m4) => {
  const opName = m1 || m3 || m2 || m4;
  return `catch (error) {
      console.error(error);
      if (typeof callback === 'function') {
        callback({
          success: false,
          message: \`${opName}: \${error instanceof Error ? error.message : "Unknown error"}\`,
          data: null,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }`;
});

code = code.replace(/callback\(\{/g, `typeof callback === 'function' && callback({`);

fs.writeFileSync('src/index.ts', code, 'utf8');
