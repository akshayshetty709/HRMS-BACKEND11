pipeline {
    agent any

    stages {
        stage('Clone Repository') {
            steps {
                sshagent(['personal-hrms-key']) {
                    sh '''
                      ssh -A -o StrictHostKeyChecking=no ubuntu@16.4.23.97  "
                      set -e
                      rm -rf /home/ubuntu/Backend
                      git clone -b main git@github.com:akshayshetty709/HRMS-BACKEND11.git /home/ubuntu/Backend
                      "
                    '''
                }
            }
        }

        stage('Add Environment File') {
            steps {
                sshagent(['personal-hrms-key']) {
                    withCredentials([
                        file(credentialsId: 'new-env-back', variable: 'ENV_FILE')
                    ]) {
                        sh '''
                            scp -o StrictHostKeyChecking=no "$ENV_FILE" ubuntu@16.4.23.97 /home/ubuntu/Backend/.env
                            ssh -o StrictHostKeyChecking=no ubuntu@ "chmod 600 /home/ubuntu/Backend/.env"
                        '''
                    }
                }
            }
        }

        stage('Deploy with Docker Compose') {
            steps {
                sshagent(['hrms-dev-key']) {
                    sh '''
                            ssh -o StrictHostKeyChecking=no ubuntu@16.4.23.97"chmod 600 /home/ubuntu/Backend/.env"
                      ssh -A -o StrictHostKeyChecking=no ubuntu@16.4.23.97 "
                            set -e && \
                            cd /home/ubuntu/Backend && \
                            docker-compose down || true && \
                            docker system prune -f && \
                            docker-compose up --build -d
                        "
                    '''
                }
            }
        }
    }
}
