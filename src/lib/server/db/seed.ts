import { getPgClient } from './index.js';
import {
	ensureDemoUserSeeded,
	DEMO_USERNAME,
	DEMO_PASSWORD
} from '../services/demo-seeder.service.js';

try {
	console.log('Seeding TimeTrack demo workspace...');
	const user = await ensureDemoUserSeeded();
	console.log(
		`Demo workspace ready for user "${user.username}" (credentials: ${DEMO_USERNAME} / ${DEMO_PASSWORD}).`
	);
} finally {
	await getPgClient().end();
}
