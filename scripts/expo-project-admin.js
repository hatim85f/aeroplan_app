const fs = require('fs');
const path = require('path');

const statePath = path.join(process.env.USERPROFILE || process.env.HOME, '.expo', 'state.json');
const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
const sessionSecret = state.auth?.sessionSecret;

if (!sessionSecret) {
  throw new Error('Expo session secret not found. Run eas login first.');
}

async function graphql(query, variables = {}) {
  const response = await fetch('https://exp.host/--/graphql', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'expo-session': sessionSecret,
    },
    body: JSON.stringify({ query, variables }),
  });
  const result = await response.json();
  if (result.errors) {
    const message = result.errors.map((error) => error.message).join('\n');
    throw new Error(message);
  }
  return result.data;
}

async function listApps() {
  const data = await graphql(`
    query AccountApps {
      me {
        username
        accounts {
          name
          apps(limit: 50, offset: 0) {
            id
            name
            slug
            fullName
          }
        }
      }
    }
  `);

  const personal = data.me.accounts.find((account) => account.name === data.me.username);
  return personal?.apps || [];
}

async function introspectAppMutation() {
  const data = await graphql(`
    query AppMutationFields {
      __type(name: "AppMutation") {
        fields {
          name
          args {
            name
            type {
              kind
              name
              ofType {
                kind
                name
                ofType {
                  kind
                  name
                }
              }
            }
          }
        }
      }
    }
  `);
  return data.__type?.fields || [];
}

async function deleteAppsByNames(names) {
  const requested = new Set(names.map((name) => name.toLowerCase()));
  const apps = await listApps();
  const matches = apps.filter((app) =>
    requested.has(String(app.name).toLowerCase()) ||
    requested.has(String(app.slug).toLowerCase()) ||
    requested.has(String(app.fullName).split('/').pop().toLowerCase())
  );
  const matchedNames = new Set(matches.flatMap((app) => [
    String(app.name).toLowerCase(),
    String(app.slug).toLowerCase(),
    String(app.fullName).split('/').pop().toLowerCase(),
  ]));
  const missing = [...requested].filter((name) => !matchedNames.has(name));

  if (missing.length) {
    console.log(`Missing: ${missing.join(', ')}`);
  }

  if (!matches.length) {
    console.log('No matching apps found.');
    return;
  }

  console.log('Scheduling deletion for:');
  matches.forEach((app) => console.log(`- ${app.fullName} (${app.id})`));

  for (const app of matches) {
    await graphql(`
      mutation DeleteApp($appId: ID!) {
        app {
          scheduleAppDeletion(appId: $appId) {
            id
          }
        }
      }
    `, { appId: app.id });
    console.log(`Deleted: ${app.fullName}`);
  }
}

async function main() {
  const command = process.argv[2] || 'list';

  if (command === 'list') {
    const apps = await listApps();
    apps.forEach((app, index) => {
      console.log(`${String(index + 1).padStart(2, ' ')}. ${app.fullName} | slug: ${app.slug} | id: ${app.id}`);
    });
    return;
  }

  if (command === 'introspect-app-mutation') {
    const fields = await introspectAppMutation();
    for (const field of fields) {
      console.log(`${field.name}(${field.args.map((arg) => arg.name).join(', ')})`);
    }
    return;
  }

  if (command === 'delete') {
    const names = process.argv.slice(3);
    if (!names.length) {
      throw new Error('Provide at least one app name to delete.');
    }
    await deleteAppsByNames(names);
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
