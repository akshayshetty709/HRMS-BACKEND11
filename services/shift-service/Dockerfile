# Use official Node image
FROM node:20

# Set working directory
WORKDIR /app

# Copy package files first (install faster using cache)
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the project
COPY . .

# Build NestJS project
RUN npm run build

# Expose your port (if HTTP)
EXPOSE 3009

# Start the microservice (Kafka)
CMD ["node", "dist/main.js"]
