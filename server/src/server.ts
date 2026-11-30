import dotenv from 'dotenv';
dotenv.config();
import app from './app';
import { isStaffPortalEnabled } from './middlewares/authMiddleware';

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server is running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  console.log(`Staff portal access: ${isStaffPortalEnabled() ? 'ENABLED' : 'DISABLED (future scope)'}`);
});
